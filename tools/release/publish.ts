import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { buildBinaries } from '@tools/release/binaries';
import * as Changeset from '@tools/release/changeset';

/**
 * Releases the default branch of a remote from this machine, with the user's
 * own git credentials. It works in a temporary worktree of the remote's branch,
 * so the checkout it runs from stays as it is:
 *
 * 1. It folds the pending changesets into the version and CHANGELOG.md.
 * 2. It regenerates `.clutch/TRACKER.md` from the issue files.
 * 3. It builds the clutch binaries, when the repository has the CLI source.
 * 4. It commits `chore(release): vX.Y.Z`, then pushes the commit and the tag
 *    `vX.Y.Z` in one atomic push, so a refused push leaves no tag behind.
 * 5. It publishes the GitHub release with the changelog section as its notes.
 *
 * With no changesets it commits only a changed tracker, and otherwise nothing.
 * When the branch moves before the push, nothing lands, and the next run picks
 * up every pending changeset. See docs/contributing/setup/releases.md.
 */
export type Released =
  | { outcome: 'released'; version: string; notes: string }
  | { outcome: 'tracker' }
  | { outcome: 'nothing' }
  /** The branch moved before the push, so nothing landed. Run the release again. */
  | { outcome: 'raced'; message: string };

export type ReleaseOptions = {
  /** A clone of the repository. Its own checkout is not touched. */
  root: string;
  /** The remote to release. Its default branch is the one released. */
  remote?: string;
  log?: (line: string) => void;
  /**
   * The commit that the branch must be at. The Sprig promoter passes the
   * verified commit, so a landing that arrives first is never released
   * unverified: the release then reports `raced` and lands nothing.
   */
  expect?: string;
};

/** Runs a command with the current environment. Bun's own default is the environment at start. */
async function run(command: string[], cwd: string) {
  const child = Bun.spawn(command, { cwd, env: process.env, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { ok: code === 0, out, err };
}

async function must(command: string[], cwd: string) {
  const result = await run(command, cwd);
  if (!result.ok) {
    throw new Error(`${command.join(' ')} failed: ${result.err || result.out}`);
  }
  return result.out.trim();
}

/**
 * Git with the repository's hooks off. The release commit holds only release
 * output of a branch whose checks already passed, and the pre-push hook would
 * run every test and journey again. GitHub pushes use the `gh` login as their
 * credential. A Sprig landing (tools/github/land.ts) pushes with it too.
 */
export const ghGit = (...args: string[]) => [
  'git',
  '-c',
  'core.hooksPath=/dev/null',
  '-c',
  'credential.https://github.com.helper=',
  '-c',
  'credential.https://github.com.helper=!gh auth git-credential',
  ...args,
];

/**
 * A push refused because the branch moved: a fetch-first or non-fast-forward
 * reject, or a ref that the remote updated at the same time. A tag that
 * already exists or a ruleset refusal is another failure.
 */
export const movedBranch =
  /\[rejected\].*\((fetch first|non-fast-forward)\)|\[remote rejected\].*(cannot lock ref|failed to update ref)/u;

/** The default branch of `remote`, from its HEAD. */
async function defaultBranchOf(root: string, remote: string) {
  const out = await must(['git', 'ls-remote', '--symref', remote, 'HEAD'], root);
  const branch = /^ref: refs\/heads\/(\S+)\s+HEAD$/mu.exec(out)?.[1];
  if (!branch) {
    throw new Error(`${remote} names no default branch.`);
  }
  return branch;
}

/** Commits the release, or the tracker alone. Returns the release, `tracker`, or null when there is nothing to commit. */
async function commitRelease(dir: string) {
  const released = await Changeset.applyRelease(dir, new Date().toISOString().slice(0, 10));
  if (existsSync(path.join(dir, '.clutch/issues'))) {
    // In a project, tools/clutch.ts runs the clutch binary that mise installs.
    await must(['bun', 'tools/clutch.ts', 'issues', '--write'], dir);
  }
  const tracker = existsSync(path.join(dir, '.clutch/TRACKER.md')) ? ['.clutch/TRACKER.md'] : [];
  if (released) {
    if (existsSync(path.join(dir, 'node_modules/.bin/oxfmt'))) {
      await must(['node_modules/.bin/oxfmt', 'CHANGELOG.md', 'package.json'], dir);
    }
    await must(
      ghGit('add', '--all', 'CHANGELOG.md', 'package.json', '.changeset', ...tracker),
      dir,
    );
    await must(
      ghGit('commit', '--quiet', '--message', `chore(release): v${released.version}`),
      dir,
    );
    return released;
  }
  if (
    tracker.length === 0 ||
    !(await must(['git', 'status', '--porcelain', '--', ...tracker], dir))
  ) {
    return null;
  }
  await must(ghGit('add', ...tracker), dir);
  await must(
    ghGit('commit', '--quiet', '--message', 'chore(tracker): regenerate the tracker'),
    dir,
  );
  return 'tracker' as const;
}

/** Runs one release. Throws on any failure but a lost push race. */
export async function release(options: ReleaseOptions): Promise<Released> {
  const { root, remote = 'origin', log = console.log, expect } = options;
  const branch = await defaultBranchOf(root, remote);
  await must(
    ['git', 'fetch', '--quiet', remote, `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`],
    root,
  );
  const base = await must(['git', 'rev-parse', `refs/remotes/${remote}/${branch}`], root);
  if (expect !== undefined && base !== expect) {
    const message = `${remote}/${branch} is at ${base.slice(0, 7)}, not at ${expect.slice(0, 7)}, so nothing is released.`;
    log(message);
    return { outcome: 'raced', message };
  }
  const dir = await mkdtemp(path.join(tmpdir(), 'clutch-release-'));
  const dist = await mkdtemp(path.join(tmpdir(), 'clutch-release-dist-'));
  let keepDist = false;
  try {
    await must(['git', 'worktree', 'add', '--quiet', '--detach', dir, base], root);
    // Without scripts, so the install sets no Git hooks.
    await must(['bun', 'install', '--frozen-lockfile', '--ignore-scripts'], dir);
    const released = await commitRelease(dir);
    if (released === null) {
      log(
        `Nothing to release on ${remote}/${branch}: no pending changesets, and the tracker is current.`,
      );
      return { outcome: 'nothing' };
    }
    const tracker = released === 'tracker';
    // Before the push, so a failure here lands nothing. Only Clutch has the CLI source.
    const repo = tracker
      ? ''
      : await must(
          [
            'gh',
            'repo',
            'view',
            await must(['git', 'remote', 'get-url', '--push', remote], root),
            '--json',
            'nameWithOwner',
            '--jq',
            '.nameWithOwner',
          ],
          root,
        );
    const archives =
      !tracker && existsSync(path.join(dir, 'apps/cli/src/main.ts'))
        ? await buildBinaries(dir, dist)
        : [];
    const tag = tracker ? [] : [`HEAD:refs/tags/v${released.version}`];
    // No tag but the release tag, even when push.followTags is set.
    const pushed = await run(
      ghGit('push', '--atomic', '--no-follow-tags', remote, `HEAD:refs/heads/${branch}`, ...tag),
      dir,
    );
    if (!pushed.ok) {
      if (movedBranch.test(pushed.err)) {
        const message = `${remote}/${branch} moved while the release ran, so nothing landed. Run the release again; it picks up every pending changeset.`;
        log(message);
        return { outcome: 'raced', message };
      }
      throw new Error(`The release push failed: ${(pushed.err || pushed.out).trim()}`);
    }
    if (tracker) {
      log(`Committed the regenerated tracker to ${remote}/${branch}.`);
      return { outcome: 'tracker' };
    }
    const version = `v${released.version}`;
    const notes = path.join(dist, 'notes.md');
    await writeFile(notes, released.section);
    const publish = [
      'gh',
      'release',
      'create',
      version,
      '--repo',
      repo,
      '--verify-tag',
      '--title',
      version,
      '--notes-file',
      notes,
      ...archives,
    ];
    const published = await run(publish, dir);
    if (!published.ok) {
      keepDist = true;
      throw new Error(
        `Pushed ${version}, but the GitHub release failed: ${(published.err || published.out).trim()}\nFinish it with: ${publish.join(' ')}`,
      );
    }
    log(`Released ${version}.`);
    return { outcome: 'released', version: released.version, notes: released.section };
  } finally {
    await run(['git', 'worktree', 'remove', '--force', dir], root);
    await rm(dir, { recursive: true, force: true });
    if (!keepDist) {
      await rm(dist, { recursive: true, force: true });
    }
  }
}

if (import.meta.main) {
  const result = await release({ root: process.cwd() });
  if (result.outcome === 'raced') {
    process.exitCode = 1;
  }
}
