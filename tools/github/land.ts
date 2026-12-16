import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Github from '@tools/github/github';
import * as LandGates from '@tools/github/land-gates';
import * as SprigConfig from '@tools/github/sprig-config';
import type { Run } from '@tools/github/stack';
import * as Publish from '@tools/release/publish';

/**
 * `bun run pr land`: Sprig's landing. From an agent's task branch, it merges
 * the branch into the default branch with a merge commit, verifies the merged
 * tree, and pushes the merge straight to the default branch, with no PR. The
 * promoter (tools/sprig/) then verifies the default branch, moves the
 * verified branch, releases and deploys, and reverts a landing that breaks
 * the default branch. `land` itself never releases or deploys.
 *
 * It refuses a dirty checkout, a run on the default branch, `sprig.land: off`
 * and a branch with nothing to land. It builds the merge in a temporary
 * checkout of `origin/<default>`, so the agent's checkout stays as it is. A
 * change above the reach of `sprig.land`, one the owner decides on, or one a
 * user can see goes through a PR (tools/github/land-gates.ts). Then the check
 * (`sprig.check`, by default `validate`) runs on the merged tree. When the default branch
 * moves before the push, it merges again on the new tip, with no new checks.
 * See docs/contributing/delivery.md#land.
 */

/** The pushes that `land` tries before it gives up on a default branch that keeps moving. */
const attempts = 5;

/** A change that `land` leaves out of the clean-checkout test: the local friction log. */
const notCode = /^\.clutch\/friction\.jsonl$/u;

/** The issue id that a branch names: `clutch/cl-123-fix` is CL-123. */
export function issueOf(branch: string) {
  const match = /^(?:[a-z0-9._-]+\/)?([a-z][a-z\d]*-\d{3,})(?:-|$)/iu.exec(branch);
  return match?.[1]?.toUpperCase();
}

/** The message of the merge commit, with the trailers that the promoter and the release read. */
export function landMessage(facts: {
  branch: string;
  subject: string;
  tier: string;
  issue?: string;
}) {
  return [
    `Land ${facts.branch}: ${facts.subject}`,
    '',
    `Sprig-Land: ${facts.branch}`,
    `Risk: ${facts.tier}`,
    ...(facts.issue ? [`Issue: ${facts.issue}`] : []),
  ].join('\n');
}

/**
 * The merge commit of `branch` into `base`, with `message`, built with
 * `git merge-tree`, so no checkout changes. A conflict refuses the landing.
 */
async function mergeCommit(run: Run, base: string, branch: string, message: string) {
  const tree = await run([
    'git',
    'merge-tree',
    '--write-tree',
    '--name-only',
    '--no-messages',
    base,
    branch,
  ]);
  if (!tree.ok) {
    const files = tree.out.split('\n').slice(1).filter(Boolean);
    throw new LandGates.RefusalError(
      [
        `${branch} does not merge cleanly into the default branch. Merge origin/<default> into ${branch}, resolve the conflicts, commit, and run land again.`,
        ...files.map((file) => `  ${file}`),
      ].join('\n'),
    );
  }
  const oid = tree.out.split('\n')[0]?.trim() ?? '';
  return Github.must(run, ['git', 'commit-tree', oid, '-p', base, '-p', branch, '-m', message]);
}

export type LandOptions = { issue?: string; dryRun?: boolean };

export type LandDeps = {
  log?: (line: string) => void;
  now?: () => number;
};

/** What `land` knows about the branch before it builds the merge. */
type Branch = { branch: string; trunk: string; subjects: string[]; issue?: string };

/** Refuses a run that cannot land, and reads the branch. */
async function readBranch(run: Run, options: LandOptions): Promise<Branch> {
  const branch = await Github.must(run, ['git', 'branch', '--show-current']);
  const trunk = await Github.defaultBranch(run);
  if (!branch) {
    throw new LandGates.RefusalError('HEAD is detached. Run land from your task branch.');
  }
  if (branch === trunk) {
    throw new LandGates.RefusalError(`land runs from a task branch, not ${trunk}.`);
  }
  const porcelain = await Github.must(run, ['git', 'status', '--porcelain']);
  const dirty = porcelain
    .split('\n')
    .map((line) => line.trim().replace(/^\S+\s+/u, ''))
    .filter((file) => file && !notCode.test(file));
  if (dirty.length > 0) {
    throw new LandGates.RefusalError(
      `The checkout has changes that are not committed: ${dirty.join(', ')}. Commit them, then run land again.`,
    );
  }
  await Github.must(run, ['git', 'fetch', '--quiet', 'origin', trunk]);
  const log = await Github.must(run, [
    'git',
    'log',
    '--reverse',
    '--format=%s',
    `origin/${trunk}..HEAD`,
  ]);
  const subjects = log.split('\n').filter(Boolean);
  if (subjects.length === 0) {
    throw new LandGates.RefusalError(
      `${branch} has no commits ahead of origin/${trunk}. Nothing to land.`,
    );
  }
  const issue = options.issue ?? issueOf(branch);
  return { branch, trunk, subjects, ...(issue ? { issue } : {}) };
}

/** Runs `sprig.check` on the merged tree in `dir`, with its output shown. Returns its seconds. */
async function check(
  run: Run,
  dir: string,
  command: string[],
  now: () => number,
  log: (line: string) => void,
) {
  if (command[0] === 'mise') {
    await Github.must(run, ['mise', 'trust', '--quiet'], { cwd: dir });
  }
  log(`Checking the merged tree: ${command.join(' ')}`);
  const start = now();
  const result = await run(command, { inherit: true, cwd: dir });
  if (!result.ok) {
    throw new LandGates.RefusalError(
      `${command.join(' ')} failed on the merged tree. Fix it on the branch, then run land again.`,
    );
  }
  return Math.round((now() - start) / 1000);
}

/**
 * Pushes the merge to the default branch. When the branch moved, it fetches
 * and merges again on the new tip, up to `attempts` pushes. Returns the
 * landed commit.
 */
async function push(
  run: Run,
  facts: { trunk: string; branch: string; message: string; sha: string },
  log: (line: string) => void,
) {
  let { sha } = facts;
  for (let attempt = 1; ; attempt += 1) {
    const pushed = await run(
      Publish.ghGit('push', '--no-follow-tags', 'origin', `${sha}:refs/heads/${facts.trunk}`),
    );
    if (pushed.ok) {
      return sha;
    }
    if (!Publish.movedBranch.test(pushed.err)) {
      throw new Error(`The push to ${facts.trunk} failed: ${(pushed.err || pushed.out).trim()}`);
    }
    if (attempt >= attempts) {
      throw new Error(
        `origin/${facts.trunk} moved ${attempts} times while land pushed, so nothing landed. Run land again; it merges on the new tip.`,
      );
    }
    log(`origin/${facts.trunk} moved. Merging again on the new tip.`);
    await Github.must(run, ['git', 'fetch', '--quiet', 'origin', facts.trunk]);
    const base = await Github.must(run, ['git', 'rev-parse', `origin/${facts.trunk}`]);
    sha = await mergeCommit(run, base, facts.branch, facts.message);
  }
}

/** Deletes the remote task branch, when origin has it. */
async function deleteRemote(run: Run, branch: string, log: (line: string) => void) {
  const heads = await run(['git', 'ls-remote', '--heads', 'origin', branch]);
  if (heads.ok && heads.out.trim()) {
    const deleted = await run(Publish.ghGit('push', 'origin', '--delete', branch));
    log(
      deleted.ok
        ? `Deleted origin/${branch}.`
        : `Could not delete origin/${branch}: ${deleted.err.trim()}`,
    );
  }
}

/** Runs `bun run pr land`. Returns the exit code: 0 when it landed, or for a dry run that passed. */
export async function land(run: Run, options: LandOptions = {}, deps: LandDeps = {}) {
  const log = deps.log ?? console.log;
  const now = deps.now ?? Date.now;
  try {
    const facts = await readBranch(run, options);
    const { branch, trunk } = facts;
    const shown = await run(['git', 'show', `origin/${trunk}:clutch.yaml`]);
    const yaml = shown.ok ? shown.out : '';
    const sprig = SprigConfig.parseSprig(yaml);
    if (sprig.land === 'off') {
      throw new LandGates.RefusalError(
        `sprig.land is off in the clutch.yaml of ${trunk}, so changes merge through PRs: bun run pr open.`,
      );
    }
    const base = await Github.must(run, ['git', 'rev-parse', `origin/${trunk}`]);
    const commonDir = await Github.must(run, [
      'git',
      'rev-parse',
      '--path-format=absolute',
      '--git-common-dir',
    ]);
    const dir = await mkdtemp(path.join(tmpdir(), 'clutch-land-'));
    try {
      await Github.must(run, ['git', 'worktree', 'add', '--quiet', '--detach', dir, base]);
      // Without scripts, so the install sets no Git hooks.
      const install = ['bun', 'install', '--frozen-lockfile', '--ignore-scripts'];
      await Github.must(run, install, { cwd: dir });
      const subject = facts.subjects[0] ?? branch;
      const draft = await mergeCommit(run, base, branch, `Land ${branch}`);
      const risk = await LandGates.landingTier(run, dir, base, draft);
      log(`The landing is risk/${risk.tier}; sprig.land reaches ${sprig.land}.`);
      await LandGates.gate(
        run,
        { trunk, base, head: draft, subjects: facts.subjects, yaml },
        { ...risk, landable: SprigConfig.landable(sprig.land, risk.tier), reach: sprig.land },
      );
      const message = landMessage({
        branch,
        subject,
        tier: risk.tier,
        ...(facts.issue ? { issue: facts.issue } : {}),
      });
      const merged = await mergeCommit(run, base, branch, message);
      await Github.must(run, ['git', 'checkout', '--quiet', '--detach', merged], { cwd: dir });
      await Github.must(run, install, { cwd: dir });
      const checkSeconds = await check(run, dir, sprig.check, now, log);
      if (options.dryRun) {
        log(
          `Dry run: ${merged.slice(0, 7)} passed every step. Without --dry-run, land pushes it to ${trunk}.`,
        );
        return 0;
      }
      const sha = await push(run, { trunk, branch, message, sha: merged }, log);
      await deleteRemote(run, branch, log);
      const record = await LandGates.writeRecord(commonDir, {
        sha,
        base,
        branch,
        ...(facts.issue ? { issue: facts.issue } : {}),
        tier: risk.tier,
        checkSeconds,
        landedAt: new Date(now()).toISOString(),
      });
      log(
        `Landed ${branch} on ${trunk} as ${sha}. The promoter verifies it, moves \`${sprig.verified}\`, then releases and deploys it. Record: ${record}`,
      );
      return 0;
    } finally {
      await run(['git', 'worktree', 'remove', '--force', dir]);
      await rm(dir, { recursive: true, force: true });
    }
  } catch (error) {
    if (error instanceof LandGates.RefusalError) {
      log(`Not landed. ${error.message}`);
      return 1;
    }
    throw error;
  }
}
