import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import * as Mark from '@/agent/mark';
import type { Stage } from '@/agent/mark';
import * as Prompt from '@/agent/prompt';
import { runAgent } from '@/agent/run';
import { commandResult } from '@/command-result';
import * as Remote from '@/doctor/remote';
import type { Gh } from '@/doctor/remote';
import * as FactoryCommand from '@/factory-command';
import * as Git from '@/git';

export type AgentDeps = { gh?: Gh; env?: globalThis.Record<string, string | undefined> };

const usageText = [
  'clutch agent prompt <name> [--issue CL-NNN] [--pr <number>]',
  'clutch agent run <name> [--issue CL-NNN] [--pr <number>]',
  'clutch agent mark <stage> [--pr <number>] [--issue CL-NNN] [--head SHA] [--note TEXT | --note-file PATH]',
].join('\n');

function parse(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      issue: { type: 'string' },
      pr: { type: 'string' },
      root: { type: 'string' },
      repo: { type: 'string' },
      head: { type: 'string' },
      note: { type: 'string' },
      'note-file': { type: 'string' },
      json: { type: 'boolean', default: false },
    },
  });
  if (values.pr !== undefined && (!/^\d+$/u.test(values.pr) || Number(values.pr) < 1)) {
    throw new Error('--pr takes the number of a pull request.');
  }
  if (values.issue !== undefined && !/^[A-Z][A-Z0-9]*-\d{3,}[a-z]?$/u.test(values.issue)) {
    throw new Error(`--issue takes an issue id such as CL-1002, not ${values.issue}.`);
  }
  if (values.note !== undefined && values['note-file'] !== undefined) {
    throw new Error('Pass --note or --note-file, not both.');
  }
  if (values.head !== undefined && !/^[0-9a-f]{40}$/u.test(values.head)) {
    throw new Error('--head takes a full 40-character commit SHA.');
  }
  return { values, pr: values.pr === undefined ? undefined : Number(values.pr), positionals };
}

async function repoFor(cwd: string, flag: string | undefined) {
  const repo = flag ?? (await Remote.originRepo(cwd));
  if (!repo) {
    throw new Error('No GitHub origin remote. Pass --repo OWNER/NAME.');
  }
  return repo;
}

/** Loads the agent and builds its prompt from the issue file and the PR. */
async function preparePrompt(name: string, options: ReturnType<typeof parse>, cwd: string, gh: Gh) {
  const { values, pr } = options;
  const root = await FactoryCommand.treeRoot(cwd, values.root);
  const { project } = root;
  const agent = await Prompt.loadAgent(root.dir, project, name);
  const issue = values.issue ? await Prompt.readIssueFile(project, values.issue) : undefined;
  const pull =
    pr === undefined ? undefined : await Prompt.readPull(gh, await repoFor(cwd, values.repo), pr);
  return {
    agent,
    project,
    prompt: Prompt.buildPrompt(agent, {
      ...(issue === undefined ? {} : { issue }),
      ...(pull === undefined ? {} : { pull }),
    }),
  };
}

/** Resolves the mark's repository and note before saving or posting it. */
async function mark(options: ReturnType<typeof parse>, role: Stage, cwd: string, gh: Gh) {
  const { values, pr } = options;
  const root = await Git.repositoryRoot(cwd);
  const repo = pr === undefined ? undefined : await repoFor(cwd, values.repo);
  const note = values['note-file'] ? await readFile(values['note-file'], 'utf-8') : values.note;
  return Mark.markStage({
    gh,
    root,
    role,
    ...(repo === undefined ? {} : { repo }),
    ...(pr === undefined ? {} : { pr }),
    ...(values.issue === undefined ? {} : { issue: values.issue }),
    ...(values.head === undefined ? {} : { head: values.head }),
    ...(note === undefined ? {} : { note }),
  });
}

async function run(args: string[], cwd: string, deps: AgentDeps) {
  const [sub, ...rest] = args;
  const gh = deps.gh ?? Remote.runGh;
  const options = parse(rest);
  const { values, positionals } = options;
  const [name, ...extra] = positionals;
  if (!['prompt', 'run', 'mark'].includes(sub ?? '') || !name || extra.length > 0) {
    throw new Error(`Usage:\n${usageText}`);
  }
  if (sub === 'prompt') {
    const { prompt } = await preparePrompt(name, options, cwd, gh);
    process.stdout.write(prompt);
    return 0;
  }
  if (sub === 'run') {
    const { agent, project, prompt } = await preparePrompt(name, options, cwd, gh);
    console.error(`Running ${agent.name} (${agent.role}) on ${agent.harness} ${agent.model}.`);
    const result = await runAgent({ agent, prompt, root: project, env: deps.env ?? process.env });
    return result.exitCode;
  }
  const role = Mark.stages.find((stage) => stage === name);
  if (!role) {
    throw new Error(`The stage is one of ${Mark.stages.join(', ')}, not ${name}.`);
  }
  const result = await mark(options, role, cwd, gh);
  if (values.json) {
    console.log(JSON.stringify({ schemaVersion: 1, ...result }));
  } else if (result.status === 'saved') {
    console.log(
      `Saved the ${result.role} marker on ${result.head.slice(0, 7)}. The first mark with --pr and --issue ${values.issue} posts it.`,
    );
  } else {
    for (const comment of result.comments) {
      console.log(
        `${comment.edited ? 'Edited' : 'Posted'} ${comment.role} on ${comment.head.slice(0, 7)}: ${comment.url}`,
      );
    }
  }
  return 0;
}

/**
 * `clutch agent prompt|run|mark`: prints the prompt of a stage agent, runs it
 * with its harness and model, or records on the PR that a stage ran. It exits
 * with the harness's code for `run`, 0 for the others, and 1 on any failure.
 */
export function agentCommand(args: string[], cwd: string, deps: AgentDeps = {}): Promise<number> {
  return commandResult(() => run(args, cwd, deps), args.includes('--json'));
}
