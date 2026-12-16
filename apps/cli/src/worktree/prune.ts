import path from 'node:path';

import type { WorktreeBackend, WorktreeRecord } from '@/worktree/backend';
import type { FindPr } from '@/worktree/list';

/** The side effects of `clutch worktree prune`, so a test can replace each one. */
export type PruneSteps = {
  readonly backend: WorktreeBackend;
  readonly findPr: FindPr;
  /** Stops the dev servers that a run in the checkout at `cwd` started. True when it stopped some. */
  readonly stopServers: (cwd: string) => Promise<boolean>;
  readonly log: (line: string) => void;
};

export type PruneResult = {
  readonly path: string;
  readonly branch: string | null;
  readonly action: 'removed' | 'kept' | 'failed';
  readonly reason: string;
};

/** True when `inner` is `outer` or a folder inside it. */
export function holds(outer: string, inner: string) {
  const relative = path.relative(outer, inner);
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** How long a checkout must sit unused before prune removes it without a finished PR. */
const idleMs = 24 * 60 * 60 * 1000;

/**
 * Why the checkout must stay, or what finished it and whether its branch goes
 * too. A merged or closed PR finishes a checkout. So does having every change
 * already in the base, such as a lane merged through an integration PR or a
 * review checkout of a merged PR, once it has sat unused for `idleMs`. A new
 * checkout has no changes of its own, so the wait keeps one that a task just
 * started.
 */
async function keepReason(
  record: WorktreeRecord,
  options: { readonly base: string; readonly cwd: string },
  steps: PruneSteps,
): Promise<{ readonly keep: string } | { readonly done: string; readonly deleteBranch: boolean }> {
  if (holds(record.path, options.cwd)) {
    return { keep: 'this command runs inside it' };
  }
  const pr = record.branch ? await steps.findPr(record.branch) : null;
  if (pr && pr.state !== 'MERGED' && pr.state !== 'CLOSED') {
    return { keep: `PR #${pr.number} is ${pr.state.toLowerCase()}` };
  }
  if (record.dirty) {
    return { keep: 'it has uncommitted changes' };
  }
  const state = await steps.backend.state({
    path: record.path,
    branch: record.branch,
    base: options.base,
  });
  if (pr) {
    const merged = pr.state === 'MERGED' || state.merged;
    // GitHub keeps a PR's head commit after it deletes the branch, so a checkout
    // at that commit loses nothing, even when no remote branch holds it.
    if (record.head === pr.head || state.merged) {
      return { done: `PR #${pr.number} is ${merged ? 'merged' : 'closed'}`, deleteBranch: merged };
    }
  }
  const idle = Date.now() - state.lastUsed.getTime() >= idleMs;
  if (state.landed && idle) {
    return { done: `its changes are all in ${options.base}`, deleteBranch: true };
  }
  if (pr) {
    return state.unpushed > 0
      ? { keep: `it has ${state.unpushed} commit(s) that no remote holds` }
      : { keep: `it has commits after PR #${pr.number}` };
  }
  if (state.landed) {
    return { keep: 'it was used in the last 24 hours' };
  }
  return record.branch
    ? { keep: `its branch has no PR, and ${options.base} lacks its changes` }
    : { keep: `its HEAD is detached, and ${options.base} lacks its changes` };
}

/**
 * `clutch worktree prune`: removes each task checkout whose PR is merged or
 * closed, or whose changes are all in the base, when nothing in it would be
 * lost. It keeps the main checkout, the one it runs in, one with an open PR,
 * one with uncommitted changes, and one with commits or changes the base and
 * its PR lack. It covers every checkout of the repository, wherever it lives.
 * It deletes the branch of a merged PR, a squash merge included, and of a
 * checkout whose changes are all in the base, and keeps the branch of a
 * closed PR.
 */
export async function pruneWorktrees(
  options: { readonly base: string; readonly cwd: string; readonly dryRun: boolean },
  steps: PruneSteps,
): Promise<PruneResult[]> {
  const [, ...tasks] = await steps.backend.list();
  const results: PruneResult[] = [];
  for (const record of tasks) {
    const { path: where, branch } = record;
    const verdict = await keepReason(record, options, steps);
    if ('keep' in verdict) {
      steps.log(`Kept ${where}: ${verdict.keep}.`);
      results.push({ path: where, branch, action: 'kept', reason: verdict.keep });
      continue;
    }
    const { done } = verdict;
    if (options.dryRun) {
      steps.log(`Would remove ${where}: ${done}.`);
      results.push({ path: where, branch, action: 'removed', reason: done });
      continue;
    }
    try {
      if (await steps.stopServers(where)) {
        steps.log(`Stopped the dev servers of ${where}.`);
      }
      await steps.backend.remove({ path: where, force: false });
      if (branch && verdict.deleteBranch) {
        await steps.backend.deleteBranch(branch);
      }
      const kept = branch && !verdict.deleteBranch ? `, kept ${branch}` : '';
      steps.log(`Removed ${where}: ${done}${kept}.`);
      results.push({ path: where, branch, action: 'removed', reason: done });
    } catch (error) {
      const reason = (error as Error).message;
      steps.log(`Failed to remove ${where}: ${reason}`);
      results.push({ path: where, branch, action: 'failed', reason });
    }
  }
  return results;
}
