import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { commandResult } from '@/command-result';
import * as Git from '@/git';
import { issuesCommand } from '@/issues-command';
import * as GitBackend from '@/worktree/git-backend';
import * as WorktreeList from '@/worktree/list';
import type { FindPr } from '@/worktree/list';
import { newWorktree } from '@/worktree/new';
import type { NewWorktreeSteps } from '@/worktree/new';
import * as Prune from '@/worktree/prune';
import { removeWorktree } from '@/worktree/remove';
import * as Settings from '@/worktree/settings';

/**
 * The main checkout of the repository that holds `cwd`. From inside a task
 * checkout, it is still the main one, so the settings and the worktree root
 * stay the same.
 */
async function mainCheckout(cwd: string) {
  const common = await Git.gitOrThrow(
    cwd,
    'rev-parse',
    '--path-format=absolute',
    '--git-common-dir',
  );
  return path.dirname(common);
}

/** The remote default branch, such as `origin/main`, or `main` without a remote. */
async function defaultBase(root: string) {
  const remote = await Git.git(root, 'rev-parse', '--abbrev-ref', 'origin/HEAD');
  return remote.ok ? remote.out : 'main';
}

async function hasDevScript(cwd: string) {
  const text = await readFile(path.join(cwd, 'package.json'), 'utf-8').catch(() => '');
  if (!text) {
    return false;
  }
  const manifest = JSON.parse(text) as { scripts?: globalThis.Record<string, string> };
  return Boolean(manifest.scripts?.['dev']);
}

async function run(command: string[], cwd: string) {
  const proc = Bun.spawn(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { code, out: out.trim(), err: err.trim() };
}

/**
 * The real side effects of `clutch worktree new`. With `json`, each log line
 * and the output of each command go to stderr, so stdout holds only the JSON
 * line.
 */
function realSteps(repoRoot: string, base: string, json: boolean): NewWorktreeSteps {
  const remote = base.includes('/') ? base.slice(0, base.indexOf('/')) : null;
  return {
    backend: GitBackend.gitBackend(repoRoot),
    fetch: () =>
      remote
        ? Git.git(repoRoot, 'fetch', '--quiet', remote)
        : Promise.resolve({ ok: true, err: '' }),
    shell: (command, cwd) =>
      Bun.spawn(['sh', '-c', command], { cwd, stdio: ['inherit', json ? 2 : 'inherit', 'inherit'] })
        .exited,
    startIssue: (issue, cwd) => issuesCommand(['set', issue, 'in_progress'], cwd),
    devCheck: async (cwd) => {
      const bun = Bun.which('bun');
      if (!bun || !(await hasDevScript(cwd))) {
        return null;
      }
      const result = await run([bun, 'run', 'dev', '--check'], cwd);
      return result.out || result.err || null;
    },
    log: (line) => (json ? console.error(line) : console.log(line)),
  };
}

/**
 * Stops the dev servers of the checkout at `cwd` through its own `dev --stop`,
 * as a command, never an import. It runs only when a dev run there left its
 * record, because a `dev` script without `--stop` would start servers instead.
 */
async function stopServers(cwd: string) {
  const bun = Bun.which('bun');
  if (!bun || !(await Bun.file(path.join(cwd, '.data/dev-run.json')).exists())) {
    return false;
  }
  const result = await run([bun, 'run', 'dev', '--stop'], cwd);
  if (result.code !== 0) {
    throw new Error(`bun run dev --stop failed in ${cwd}: ${result.err || result.out}`);
  }
  return true;
}

/** The PR of `branch` from gh, or null when gh is missing, signed out, or finds none. */
const findPr =
  (repoRoot: string): FindPr =>
  async (branch) => {
    const gh = Bun.which('gh');
    if (!gh) {
      return null;
    }
    const result = await run(
      [gh, 'pr', 'view', branch, '--json', 'number,url,state,headRefOid'],
      repoRoot,
    );
    if (result.code !== 0) {
      return null;
    }
    const { headRefOid, ...pr } = JSON.parse(result.out);
    return { ...pr, head: headRefOid };
  };

async function runCommand(args: string[], cwd: string): Promise<number> {
  const [action, ...rest] = args;
  const repoRoot = await mainCheckout(cwd);
  if (action === 'new') {
    const { values, positionals } = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        issue: { type: 'string' },
        base: { type: 'string' },
        runner: { type: 'string' },
        check: { type: 'boolean' },
        json: { type: 'boolean' },
      },
    });
    const base = values.base ?? (await defaultBase(repoRoot));
    const json = values.json ?? false;
    const made = await newWorktree(
      {
        repoRoot,
        slug: positionals[0],
        ...(values.issue === undefined ? {} : { issue: values.issue }),
        base,
        settings: await Settings.worktreeSettings(repoRoot),
        ...(values.runner === undefined ? {} : { runner: values.runner }),
        check: values.check ?? false,
      },
      realSteps(repoRoot, base, json),
    );
    if (json) {
      const { path: at, branch, runner, check } = made;
      console.log(JSON.stringify({ path: at, branch, runner, check }));
    }
    return made.check?.exitCode ?? 0;
  }
  if (action === 'rm') {
    const { values, positionals } = parseArgs({
      args: rest,
      allowPositionals: true,
      options: { force: { type: 'boolean' }, base: { type: 'string' } },
    });
    await removeWorktree(
      {
        slug: positionals[0],
        force: values.force ?? false,
        base: values.base ?? (await defaultBase(repoRoot)),
        settings: await Settings.worktreeSettings(repoRoot),
      },
      { backend: GitBackend.gitBackend(repoRoot), stopServers, log: (line) => console.log(line) },
    );
    return 0;
  }
  if (action === 'prune') {
    const { values } = parseArgs({
      args: rest,
      options: { 'dry-run': { type: 'boolean' }, base: { type: 'string' } },
    });
    const results = await Prune.pruneWorktrees(
      {
        base: values.base ?? (await defaultBase(repoRoot)),
        cwd: await realpath(cwd),
        dryRun: values['dry-run'] ?? false,
      },
      {
        backend: GitBackend.gitBackend(repoRoot),
        findPr: findPr(repoRoot),
        stopServers,
        log: (line) => console.log(line),
      },
    );
    return results.some((result) => result.action === 'failed') ? 1 : 0;
  }
  if (action === 'list') {
    const { values } = parseArgs({ args: rest, options: { json: { type: 'boolean' } } });
    const worktrees = await WorktreeList.listWorktrees(
      GitBackend.gitBackend(repoRoot),
      findPr(repoRoot),
    );
    console.log(
      values.json ? JSON.stringify(worktrees, null, 2) : WorktreeList.formatWorktrees(worktrees),
    );
    return 0;
  }
  throw new Error(
    'Run clutch worktree new <slug> [--issue CL-NNN] [--base REF] [--runner NAME] [--check] [--json], clutch worktree list [--json], clutch worktree rm <slug> [--force], or clutch worktree prune [--dry-run] [--base REF].',
  );
}

/** `clutch worktree`: a separate checkout for each task, through the git backend. */
export function worktreeCommand(args: string[], cwd: string): Promise<number> {
  return commandResult(() => runCommand(args, cwd), false);
}
