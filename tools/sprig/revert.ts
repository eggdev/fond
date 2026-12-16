import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Github from '@tools/github/github';
import * as Changeset from '@tools/release/changeset';
import * as Publish from '@tools/release/publish';
import type { Context } from '@tools/sprig/context';
import * as SprigContext from '@tools/sprig/context';
import type { Commit } from '@tools/sprig/history';
import * as History from '@tools/sprig/history';

/**
 * The revert that the promoter pushes straight to the default branch when a
 * commit turned it red. Like a landing, it needs no PR: local CI checks it
 * after the push, and the promoter verifies it like any other commit.
 */

/** How many times the revert tries again when the branch moves under its push. */
const attempts = 3;

/** What the changelog says about the revert: the PR's title for a PR merge, or the subject. */
function titleOf(commit: Commit) {
  if (History.pullOf(commit)) {
    const title = commit.message
      .split('\n')
      .slice(1)
      .find((line) => line.trim());
    return title?.trim() ?? commit.subject;
  }
  return commit.subject;
}

/** The message of the revert of `culprit`, with the trailers that Sprig reads back. */
function revertMessage(culprit: Commit, reason: string) {
  return [
    `Revert "${culprit.subject}"`,
    '',
    `This reverts commit ${culprit.sha}.`,
    '',
    `Sprig-Revert: ${culprit.sha}`,
    `Reason: ${reason}`,
  ].join('\n');
}

export type RevertOutcome = { outcome: 'pushed'; sha: string } | { outcome: 'conflict' };

/** One attempt in the detached worktree `dir`, at the tip of the default branch. */
async function attempt(
  context: Context,
  dir: string,
  change: { culprit: Commit; reason: string },
): Promise<RevertOutcome | 'moved'> {
  const { run, trunk } = context;
  const { culprit, reason } = change;
  const git = (...args: string[]) => Publish.ghGit('-C', dir, ...args);
  // A merge commit names its first parent, the default branch, as the side to keep.
  const mainline = culprit.parents.length > 1 ? ['-m', '1'] : [];
  const reverted = await run(git('revert', '--no-commit', ...mainline, culprit.sha));
  if (!reverted.ok) {
    await run(git('revert', '--abort'));
    return { outcome: 'conflict' };
  }
  const changeset = path.join(
    dir,
    Changeset.changesetDir,
    `sprig-revert-${SprigContext.short(culprit.sha)}.md`,
  );
  await mkdir(path.dirname(changeset), { recursive: true });
  await writeFile(
    changeset,
    Changeset.changesetText(
      await Changeset.packageName(dir),
      'patch',
      `Revert "${titleOf(culprit)}"`,
    ),
  );
  await Github.must(run, git('add', '--all'));
  await Github.must(run, git('commit', '--quiet', '--message', revertMessage(culprit, reason)));
  const pushed = await run(git('push', 'origin', `HEAD:refs/heads/${trunk}`));
  if (!pushed.ok) {
    if (Publish.movedBranch.test(pushed.err)) {
      return 'moved';
    }
    throw new Error(`The push of the revert failed: ${(pushed.err || pushed.out).trim()}`);
  }
  return { outcome: 'pushed', sha: await Github.must(run, git('rev-parse', 'HEAD')) };
}

/**
 * Reverts `culprit` on a fresh detached worktree of the default branch's tip,
 * and pushes the revert straight to the branch. When the branch moves before
 * the push, it starts again from the new tip. A revert that does not apply
 * cleanly lands nothing and reports `conflict`.
 */
export async function revertOnMain(
  context: Context,
  change: { culprit: Commit; reason: string },
): Promise<RevertOutcome> {
  const { run, root, trunk, log } = context;
  for (let tries = 1; tries <= attempts; tries += 1) {
    await Github.must(run, [
      'git',
      '-C',
      root,
      'fetch',
      '--quiet',
      'origin',
      `+refs/heads/${trunk}:refs/remotes/origin/${trunk}`,
    ]);
    const dir = await mkdtemp(path.join(tmpdir(), 'clutch-sprig-revert-'));
    try {
      await Github.must(run, [
        'git',
        '-C',
        root,
        'worktree',
        'add',
        '--quiet',
        '--detach',
        dir,
        `refs/remotes/origin/${trunk}`,
      ]);
      const outcome = await attempt(context, dir, change);
      if (outcome !== 'moved') {
        return outcome;
      }
      log(
        `${trunk} moved before the revert of ${SprigContext.short(change.culprit.sha)} landed. Trying again.`,
      );
    } finally {
      await run(['git', '-C', root, 'worktree', 'remove', '--force', dir]);
      await rm(dir, { recursive: true, force: true });
    }
  }
  throw new Error(
    `${trunk} moved under each of ${attempts} pushes of the revert of ${SprigContext.short(change.culprit.sha)}. The next tick tries again.`,
  );
}
