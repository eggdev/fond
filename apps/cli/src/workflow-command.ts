import { parseArgs } from 'node:util';

import { Effect } from 'effect';

import { commandResult } from '@/command-result';
import * as Remote from '@/doctor/remote';
import type { Gh } from '@/doctor/remote';
import * as FactoryCommand from '@/factory-command';
import * as Discover from '@/workflow/discover';
import * as Handlers from '@/workflow/handlers';
import type { ExecutionMode } from '@/workflow/kernel.machine';
import * as Runner from '@/workflow/runner';
import type { StepHandlerMap } from '@/workflow/runner';

export type WorkflowDeps = {
  readonly gh?: Gh;
  readonly env?: globalThis.Record<string, string | undefined>;
  readonly handlers?: StepHandlerMap<string, unknown>;
};

const usageText = [
  'clutch workflow list [--root DIR] [--json]',
  'clutch workflow run <name> [--issue CL-NNN] [--ticket CL-1000] [--pr <number>] [--execution parallel|sequential] [--dry-run] [--root DIR] [--repo OWNER/NAME] [--json]',
].join('\n');

function parse(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      issue: { type: 'string' },
      ticket: { type: 'string' },
      pr: { type: 'string' },
      execution: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      root: { type: 'string' },
      repo: { type: 'string' },
      json: { type: 'boolean', default: false },
    },
  });
  if (values.pr !== undefined && (!/^\d+$/u.test(values.pr) || Number(values.pr) < 1)) {
    throw new Error('--pr takes the number of a pull request.');
  }
  if (values.issue !== undefined && !/^[A-Z][A-Z0-9]*-\d{3,}[a-z]?$/u.test(values.issue)) {
    throw new Error(`--issue takes an issue id such as CL-1002, not ${values.issue}.`);
  }
  if (values.ticket !== undefined && !/^[A-Z][A-Z0-9]*-\d+$/u.test(values.ticket)) {
    throw new Error(`--ticket takes a ticket id such as CL-1000, not ${values.ticket}.`);
  }
  if (
    values.execution !== undefined &&
    values.execution !== 'parallel' &&
    values.execution !== 'sequential'
  ) {
    throw new Error('--execution takes parallel or sequential.');
  }
  return {
    values,
    pr: values.pr === undefined ? undefined : Number(values.pr),
    execution: values.execution as ExecutionMode | undefined,
    positionals,
  };
}

async function runList(cwd: string, rootFlag: string | undefined, json: boolean) {
  const root = await FactoryCommand.treeRoot(cwd, rootFlag);
  const files = await Discover.listWorkflowFiles(root.dir);
  const items = [];
  for (const entry of files) {
    const { config, problems } = await Discover.loadWorkflowModule(entry.file, entry.name);
    items.push({
      name: entry.name,
      file: entry.relativeFile,
      valid: problems.length === 0,
      ...(config
        ? {
            description: config.description,
            execution: config.execution,
            maxRounds: config.maxRounds,
            steps: config.steps.map((step) => step.id),
          }
        : { problems }),
    });
  }
  if (json) {
    console.log(JSON.stringify({ schemaVersion: 1, workflows: items }, null, 2));
    return 0;
  }
  if (items.length === 0) {
    console.log('No workflows in factory/workflows/.');
    return 0;
  }
  for (const item of items) {
    const mode = 'execution' in item ? `${item.execution}, maxRounds=${item.maxRounds}` : 'invalid';
    const steps = 'steps' in item && item.steps ? ` [${item.steps.join(', ')}]` : '';
    console.log(`${item.name}  (${mode})${steps}`);
  }
  return 0;
}

async function repoForPull(cwd: string, flag: string | undefined, pr: number | undefined) {
  if (pr === undefined) {
    return;
  }
  const repo = flag ?? (await Remote.originRepo(cwd));
  if (!repo) {
    throw new Error('No GitHub origin remote. Pass --repo OWNER/NAME.');
  }
  return repo;
}

async function runCommand(args: string[], cwd: string, deps: WorkflowDeps) {
  const [sub, ...rest] = args;
  const options = parse(rest);
  const { values, pr, execution, positionals } = options;

  if (sub === 'list' && positionals.length === 0) {
    return runList(cwd, values.root, values.json);
  }
  const [name, ...extra] = positionals;
  if (sub !== 'run' || !name || extra.length > 0) {
    throw new Error(`Usage:\n${usageText}`);
  }

  const root = await FactoryCommand.treeRoot(cwd, values.root);
  const definition = await Discover.loadWorkflowByName(root.dir, name);
  const gh = deps.gh ?? Remote.runGh;
  const repo = await repoForPull(cwd, values.repo, pr);
  const handlerOptions = {
    factoryRoot: root.dir,
    projectRoot: root.project,
    dryRun: values['dry-run'],
    gh,
    ...(repo === undefined ? {} : { repo }),
    env: deps.env ?? process.env,
  };
  const handlers = deps.handlers ?? Handlers.buildDefaultHandlers(definition, handlerOptions);

  const result = await Effect.runPromise(
    Runner.runWorkflow({
      definition,
      handlers,
      ...Handlers.buildWorkflowHooks(definition, handlerOptions),
      root: root.project,
      ...(execution === undefined ? {} : { execution }),
      ...(values.issue === undefined ? {} : { issue: values.issue }),
      ...(values.ticket === undefined ? {} : { ticket: values.ticket }),
      ...(pr === undefined ? {} : { pr }),
      ...(values.json
        ? {}
        : {
            onStep: (entry) =>
              Effect.sync(() => {
                const suffix = entry.note ? ` (${entry.note})` : '';
                console.error(
                  `[${definition.name}] round ${entry.round} rev ${entry.revision} ${entry.stepId}: ${entry.outcome}${suffix}`,
                );
              }),
          }),
    }),
  );

  if (values.json) {
    console.log(JSON.stringify({ schemaVersion: 1, ...result }, null, 2));
  } else {
    console.log(
      `Workflow "${result.workflow}" finished with status ${result.status} (${result.execution}, round ${result.round}/${result.maxRounds}, ${result.trace.length} step runs).`,
    );
  }
  return result.status === 'passed' ? 0 : 1;
}

/**
 * `clutch workflow list|run`: lists verified factory workflows or runs one
 * locally through the LemmaScript-verified state machine and Effect runner.
 */
export function workflowCommand(
  args: string[],
  cwd: string,
  deps: WorkflowDeps = {},
): Promise<number> {
  return commandResult(() => runCommand(args, cwd, deps), args.includes('--json'));
}
