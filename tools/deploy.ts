import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as DeployLock from '@tools/deploy-lock';
import * as Github from '@tools/github/github';
import * as NeedsOwner from '@tools/github/needs-owner';
import type { Result, Run as GitHubRun } from '@tools/github/stack';
import { deployTarget } from '@tools/sprig/deploy-target';
import { parse } from 'yaml';

/**
 * Deploys or verifies the tip of `origin/main` from this machine, or, with
 * Sprig on, the tip of its verified branch. `deploy:` in
 * clutch.yaml names `command`, `url`, and optional `revision`, `waitSeconds`,
 * and `verify`. With no commit named, it takes the verified tip when Sprig is
 * on, and otherwise the tip of `origin/main`. Refuses older commits, locks per repo, runs in a detached
 * worktree, posts the `deploy` commit status, and asks the owner on failure.
 * `verify` skips `command` and requires `revision`. `check` fails past kickoff
 * with a shippable app and no `deploy:`.
 * See docs/principles/proof-gates-code.md#a-gate-with-no-proof-fails.
 */
export type Deploy = {
  command: string[];
  url: string;
  /** A URL whose body is the commit that production runs, or JSON `{ revision }`, such as `/health`. */
  revision?: string;
  /** Optional custom post-deploy check run with `DEPLOY_URL` and `DEPLOY_SHA` before journeys. */
  verify?: string[];
  /** Seconds to poll `revision` while a rollout warms up (default 0: check once). */
  waitSeconds?: number;
};

/** Optional timing overrides for post-deploy polling (used in tests). */
export type TimingOptions = {
  /** Milliseconds between revision polls (default 3000). */
  pollMs?: number;
};

/** The GitHub helpers' runner, which can also run a command in `cwd`. */
type Run = (
  command: string[],
  options?: Parameters<GitHubRun>[1] & { cwd?: string },
) => Promise<Result>;

export function deployOf(root: string) {
  const file = path.join(root, 'clutch.yaml');
  if (!existsSync(file)) {
    return null;
  }
  return (parse(readFileSync(file, 'utf-8')) as { deploy?: Deploy } | null)?.deploy ?? null;
}

/** The problem with a project past kickoff that ships an app and names no deploy, or null. */
export function deployProblem(root: string) {
  if (existsSync(path.join(root, 'KICKOFF.md')) || deployOf(root)) {
    return null;
  }
  const apps = path.join(root, 'apps');
  const shippable =
    existsSync(apps) &&
    readdirSync(apps).some((name) => {
      const manifest = path.join(apps, name, 'package.json');
      if (!existsSync(manifest)) {
        return false;
      }
      const tags = (JSON.parse(readFileSync(manifest, 'utf-8')) as { nx?: { tags?: string[] } }).nx
        ?.tags;
      return !tags?.includes('platform:cli') && !tags?.includes('platform:native');
    });
  return shippable
    ? 'clutch.yaml names no `deploy:`, so nothing puts this project in production. Name its command and url.'
    : null;
}

/** The commit status that shows the result of each deploy. It is for people to read and decides nothing. */
export const deployContext = 'deploy';

/** Posts the `deploy` commit status of `sha`. */
async function postStatus(
  run: Run,
  repo: string,
  sha: string,
  state: 'success' | 'failure',
  description: string,
) {
  const args = ['gh', 'api', '--method', 'POST', `repos/${repo}/statuses/${sha}`];
  await Github.must(run, [
    ...args,
    '-f',
    `state=${state}`,
    '-f',
    `context=${deployContext}`,
    '-f',
    `description=${description}`,
  ]);
}

const body = (sha: string, url: string, failure: string, output: string, ship: boolean) => `## Goal

Production at ${url} ${ship ? `failed after the deploy of ${sha}` : `failed verification for ${sha}`}: ${failure}

## Options

A. Revert the PR of the merge with \`bun run pr revert <number>\`. B. Fix forward on a new PR.

## What each option changes for users

A restores the last good build. B leaves the failure live until the fix ships.

## My pick

A, because users are on a broken build.

${output.slice(-1500)}
`;

/** Reads a commit SHA from plain text or JSON `{ revision }`, such as `GET /health`. */
function extractRevision(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{')) {
    return trimmed;
  }
  try {
    const parsed = JSON.parse(trimmed) as { revision?: unknown };
    return typeof parsed?.revision === 'string' ? parsed.revision.trim() : trimmed;
  } catch {
    return trimmed;
  }
}

/** Confirms production reports `sha` at `config.revision`, polling up to `waitSeconds`. */
async function reportsRevision(config: Deploy, sha: string, pollMs = 3000) {
  if (!config.revision) {
    return null;
  }
  const deadline = Date.now() + Math.max(0, config.waitSeconds ?? 0) * 1000;
  for (;;) {
    let problem: string | null;
    try {
      const response = await fetch(config.revision, { signal: AbortSignal.timeout(10_000) });
      const reported = extractRevision(await response.text());
      problem =
        response.ok && reported.length >= 7 && sha.startsWith(reported)
          ? null
          : `${config.revision} reports ${JSON.stringify(reported.slice(0, 80))}, not ${sha}.`;
    } catch (error) {
      problem = `${config.revision} could not be read: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (problem === null || Date.now() >= deadline) {
      return problem;
    }
    await Bun.sleep(Math.min(pollMs, Math.max(1, deadline - Date.now())));
  }
}

/** Runs `command` once, retrying once on failure. */
async function runWithRetry(
  run: Run,
  command: string[],
  options: { cwd: string; env?: Record<string, string> },
) {
  const call =
    options.env === undefined ? { cwd: options.cwd } : { cwd: options.cwd, env: options.env };
  const first = await run(command, call);
  if (first.ok) {
    return { ok: true, rerun: false, output: '' };
  }
  const again = await run(command, call);
  return { ok: again.ok, rerun: true, output: again.err || again.out };
}

/** Runs the optional deploy command in `dir`, then proves production. Returns the exit code. */
async function shipAndProve(
  run: Run,
  options: {
    config: Deploy;
    dir: string;
    repo: string;
    sha: string;
    ship: boolean;
    log: (line: string) => void;
    timing?: TimingOptions;
  },
) {
  const { config, dir, repo, sha, ship, log, timing } = options;
  /** Posts the red `status`, then asks the owner once about `failure`. Returns the exit code. */
  const failed = async (status: string, failure: string, output: string) => {
    log(failure);
    await postStatus(run, repo, sha, 'failure', status);
    const file = path.join(tmpdir(), `deploy-${sha}.md`);
    await writeFile(file, body(sha, config.url, failure, output, ship));
    const title = ship
      ? `Production failed after the deploy of ${sha.slice(0, 7)}`
      : `Production verification failed for ${sha.slice(0, 7)}`;
    await NeedsOwner.ask(run, title, file);
    return 1;
  };
  if (ship) {
    const shipped = await run(config.command, { cwd: dir });
    if (!shipped.ok) {
      const output = shipped.err || shipped.out;
      return failed('The deploy command failed.', `The deploy failed: ${output}`, output);
    }
  }
  const wrong = await reportsRevision(config, sha, timing?.pollMs);
  if (wrong) {
    return failed(
      'Production does not report the deployed commit.',
      `Production does not run the deployed commit: ${wrong}`,
      '',
    );
  }
  let rerun = false;
  if (config.verify && config.verify.length > 0) {
    const check = await runWithRetry(run, config.verify, {
      cwd: dir,
      env: { DEPLOY_URL: config.url, DEPLOY_SHA: sha },
    });
    if (!check.ok) {
      return failed(
        'The post-deploy verify command failed twice.',
        `The production verify command failed twice on ${config.url}.`,
        check.output,
      );
    }
    if (check.rerun) {
      log('Production verify flake: it failed once and passed on the rerun.');
    }
    rerun ||= check.rerun;
  }
  const journeys = ['bun', 'tools/journeys/run.ts', '--production', config.url];
  const proved = await runWithRetry(run, journeys, { cwd: dir });
  if (!proved.ok) {
    return failed(
      'The core journeys failed twice on production.',
      `The production proof failed: ${config.url} failed its core journeys twice.`,
      proved.output,
    );
  }
  if (proved.rerun) {
    log('Production journey flake: it failed once and passed on the rerun.');
  }
  rerun ||= proved.rerun;
  await postStatus(
    run,
    repo,
    sha,
    'success',
    rerun ? `Proven on ${config.url} after one rerun.` : `Proven on ${config.url}.`,
  );
  return 0;
}

/** The text of the clutch.yaml of `commit`, or null. */
async function clutchYamlAt(run: Run, root: string, commit: string) {
  const file = await run(['git', '-C', root, 'show', `${commit}:clutch.yaml`]);
  return file.ok ? file.out : null;
}

/** Fetches `origin/<default>` and runs `shipAndProve` in a detached worktree at its tip. */
async function runTip(
  root: string,
  run: Run,
  sha: string | undefined,
  log: (line: string) => void,
  ship: boolean,
  timing?: TimingOptions,
) {
  const repo = await Github.must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  const state = DeployLock.stateDir(repo);
  const unlock = await DeployLock.lock(state, log);
  const dir = await mkdtemp(path.join(tmpdir(), 'clutch-deploy-'));
  try {
    const branch = await Github.defaultBranch(run);
    const main = `refs/remotes/origin/${branch}`;
    await Github.must(run, [
      'git',
      '-C',
      root,
      'fetch',
      '--quiet',
      'origin',
      `+refs/heads/${branch}:${main}`,
    ]);
    const tip = await Github.must(run, [
      'git',
      '-C',
      root,
      'rev-parse',
      '--verify',
      `${main}^{commit}`,
    ]);
    const yaml = await clutchYamlAt(run, root, tip);
    const config =
      yaml === null ? null : ((parse(yaml) as { deploy?: Deploy } | null)?.deploy ?? null);
    if (!config) {
      log('clutch.yaml names no `deploy:`. Nothing deployed.');
      return 0;
    }
    if (!ship && !config.revision) {
      log(
        'verify needs `deploy.revision` in clutch.yaml so production proves which commit is live.',
      );
      return 1;
    }
    const target = await deployTarget(run, { root, yaml, branch, tip, sha });
    if ('refusal' in target) {
      log(target.refusal);
      return 1;
    }
    const { commit } = target;
    // The shipped commit names how it ships: an unverified tip cannot change it.
    const own = commit === tip ? yaml : await clutchYamlAt(run, root, commit);
    const shipped = own && (parse(own) as { deploy?: Deploy } | null)?.deploy;
    if (!shipped) {
      log(`clutch.yaml at ${commit.slice(0, 7)} names no \`deploy:\`. Nothing deployed.`);
      return 0;
    }
    // Exactly the commit: no uncommitted change of the checkout ships.
    await Github.must(run, [
      'git',
      '-C',
      root,
      'worktree',
      'add',
      '--quiet',
      '--detach',
      dir,
      commit,
    ]);
    const installed = await run(['bun', 'install', '--frozen-lockfile', '--ignore-scripts'], {
      cwd: dir,
    });
    if (!installed.ok) {
      throw new Error(
        `bun install failed in the deploy worktree: ${installed.err || installed.out}`,
      );
    }
    return await shipAndProve(run, {
      config: shipped,
      dir,
      repo,
      sha: commit,
      ship,
      log,
      ...(timing === undefined ? {} : { timing }),
    });
  } finally {
    await run(['git', '-C', root, 'worktree', 'remove', '--force', dir]);
    await rm(dir, { recursive: true, force: true });
    await unlock();
  }
}

export function deploy(
  root: string,
  run: Run,
  sha: string | undefined,
  log: (line: string) => void,
  timing?: TimingOptions,
) {
  return runTip(root, run, sha, log, true, timing);
}

/** Proves an already-deployed `origin/main` tip without re-running `deploy.command`. */
export function verify(
  root: string,
  run: Run,
  sha: string | undefined,
  log: (line: string) => void,
  timing?: TimingOptions,
) {
  return runTip(root, run, sha, log, false, timing);
}

/** Runs a command, in `cwd` and with extra `env` when given. */
export const spawnRun: Run = async (command, options) => {
  const cwd = options?.cwd === undefined ? {} : { cwd: options.cwd };
  const env = options?.env === undefined ? {} : { env: { ...process.env, ...options.env } };
  const child = Bun.spawn(command, { ...cwd, ...env, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { ok: code === 0, out, err };
};

if (import.meta.main) {
  const [action, sha] = process.argv.slice(2);
  const root = process.cwd();
  if (action === 'deploy') {
    process.exitCode = await deploy(root, spawnRun, sha, console.log);
  } else if (action === 'verify') {
    process.exitCode = await verify(root, spawnRun, sha, console.log);
  } else if (action === 'check') {
    const problem = deployProblem(root);
    if (problem) {
      console.error(problem);
      process.exitCode = 1;
    }
  } else {
    console.error('Usage: bun tools/deploy.ts deploy [<sha>] | verify [<sha>] | check');
    process.exitCode = 2;
  }
}
