import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as Intake from '@/clutch-config/intake';
import { loadClutchConfig } from '@/clutch-config/load';
import { commandResult } from '@/command-result';
import * as Format from '@/format';
import * as Git from '@/git';
import * as New from '@/issues/new';
import { nextIssue } from '@/issues/next';
import * as Parse from '@/issues/parse';
import type { Issue, IssueError } from '@/issues/parse';
import * as Render from '@/issues/render';

const usage =
  'Usage: clutch issues [--write | --check [--fresh]] [--json]\n       clutch issues next [--stack] [--json]\n       clutch issues set <id> <status> [--pr URL] [--owner NAME]\n       clutch issues new --phase P --title TEXT [--depends CL-NNN,...] [--owner NAME] [--range CL-NNN..CL-NNN] [--json]';

function describe(error: IssueError) {
  return [error.file, error.field, error.message].filter(Boolean).join(': ');
}

/** The tracker as `clutch issues --write` writes it. */
function tracker(root: string, issues: Issue[]) {
  return Format.formatText(root, Render.trackerFile, `${Render.renderTracker(issues)}\n`);
}

async function readTracker(root: string) {
  try {
    return await readFile(path.join(root, Render.trackerFile), 'utf-8');
  } catch {
    return '';
  }
}

/** Replaces the value of each top-level `key:` line in the frontmatter of `text`. */
function setFields(text: string, values: globalThis.Record<string, string>) {
  const block = Parse.frontmatter(text);
  if (!block) {
    throw new Error('The issue file has no frontmatter.');
  }
  let { yaml } = block;
  for (const [key, value] of Object.entries(values)) {
    yaml = yaml.replace(new RegExp(`^${key}:.*$`, 'mu'), `${key}: ${value}`);
  }
  return `---\n${yaml}---\n${text.slice(block.end)}`;
}

async function setIssue(
  root: string,
  issues: Issue[],
  positionals: string[],
  options: { pr?: string; owner?: string },
) {
  const [id, status] = positionals;
  const issue = issues.find((candidate) => candidate.id === id);
  if (!issue) {
    throw new Error(`No issue ${id} in .clutch/issues.`);
  }
  if (status === undefined || !(Parse.statuses as ReadonlyArray<string>).includes(status)) {
    throw new Error(`Status must be one of ${Parse.statuses.join(', ')}.`);
  }
  if (options.owner !== undefined && !Parse.ownerPattern.test(options.owner)) {
    throw new Error(`Owner must be agent, brendan or an agent name. Got ${options.owner}.`);
  }
  const values: globalThis.Record<string, string> = { status };
  if (options.pr !== undefined) {
    values['pr'] = `'${options.pr}'`;
  }
  if (options.owner !== undefined) {
    values['owner'] = options.owner;
  }
  const file = path.join(root, issue.file);
  await writeFile(file, setFields(await readFile(file, 'utf-8'), values));
  await Format.formatFile(root, issue.file);
}

function printList(issues: Issue[]) {
  for (const issue of issues) {
    console.log(
      `${issue.id.padEnd(7)} ${issue.status.padEnd(11)} ${issue.phase.padEnd(5)} ${issue.title}`,
    );
  }
}

/**
 * `--check` passes when every issue file is valid, which `run` makes sure of
 * first. The release generates the tracker on the default branch, so a pull
 * request never has to bring it up to date. `--fresh` also requires the
 * committed tracker to match the issue files.
 */
async function checkTracker(root: string, issues: Issue[], fresh: boolean) {
  if (!fresh) {
    return 0;
  }
  const current = (await readTracker(root)) === (await tracker(root, issues));
  if (!current) {
    console.error(
      `${Render.trackerFile} is stale. Run: mise exec -- bun run clutch issues --write`,
    );
  }
  return current ? 0 : 2;
}

/** The tracker states that `factory.intake.tracker` in clutch.yaml marks as ready. */
async function readyStates(root: string) {
  const loaded = await loadClutchConfig(root);
  if (loaded.kind === 'invalid') {
    throw new Error('clutch.yaml is not valid. Run `clutch doctor --check` to see why.');
  }
  return Intake.intakeOf(loaded.kind === 'loaded' ? loaded.config : undefined).tracker;
}

async function run(args: string[], cwd: string): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      write: { type: 'boolean' },
      check: { type: 'boolean' },
      fresh: { type: 'boolean' },
      json: { type: 'boolean' },
      stack: { type: 'boolean' },
      pr: { type: 'string' },
      owner: { type: 'string' },
      phase: { type: 'string' },
      title: { type: 'string' },
      depends: { type: 'string' },
      range: { type: 'string' },
    },
  });
  const [action, ...rest] = positionals;
  const root = await Git.repositoryRoot(cwd);
  const { issues, errors } = await Parse.readIssues(root);
  if (errors.length > 0) {
    if (values.json) {
      console.log(JSON.stringify({ schemaVersion: 1, issues, errors }));
    } else {
      console.error(errors.map(describe).join('\n'));
    }
    return 1;
  }

  if (action === 'next' && rest.length === 0) {
    const issue = nextIssue(issues, {
      ...(values.stack === undefined ? {} : { stack: values.stack }),
      ready: await readyStates(root),
    });
    if (values.json) {
      console.log(JSON.stringify({ schemaVersion: 1, issue: issue ?? null }));
    } else {
      console.log(issue ? `${issue.id}  ${issue.title}\n${issue.file}` : 'No unblocked issue.');
    }
    return issue ? 0 : 1;
  }
  if (action === 'new' && rest.length === 0) {
    const created = await New.newIssue(root, values);
    await Format.formatFile(root, created.file);
    console.log(
      values.json
        ? JSON.stringify({ schemaVersion: 1, ...created })
        : `${created.id}  ${created.file}`,
    );
    return 0;
  }
  if (action === 'set' && rest.length === 2) {
    await setIssue(root, issues, rest, values);
    console.log(`${rest[0]} is ${rest[1]}.`);
    return 0;
  }
  if (action !== undefined) {
    throw new Error(usage);
  }

  if (values.check) {
    return checkTracker(root, issues, values.fresh === true);
  }
  if (values.write) {
    await writeFile(path.join(root, Render.trackerFile), await tracker(root, issues));
  }
  if (values.json) {
    console.log(JSON.stringify({ schemaVersion: 1, issues, errors }));
  } else {
    printList(issues);
  }
  return 0;
}

/** `clutch issues`: list, pick and update the issues in `.clutch/issues`. */
export function issuesCommand(args: string[], cwd: string): Promise<number> {
  return commandResult(() => run(args, cwd), args.includes('--json'));
}
