import * as Github from '@tools/github/github';
import * as Revert from '@tools/github/revert';
import * as Checks from '@tools/sprig/checks';
import type { Context, Judged } from '@tools/sprig/context';
import * as SprigContext from '@tools/sprig/context';
import * as History from '@tools/sprig/history';
import { revertOnMain } from '@tools/sprig/revert';
import type { Bisect, State } from '@tools/sprig/state';

/**
 * What the promoter does with a red commit, one step a tick. It never waits:
 * each tick reads the statuses on GitHub and takes the next step.
 *
 * 1. The first red of a check asks local CI to run that check again, so one
 *    flaky run reverts nothing.
 * 2. A second red finds the commit that caused it. The first commit after
 *    the verified one that is not release output is the culprit when it is
 *    the only one. Otherwise a bisect asks local CI to test the failed checks
 *    at the middle commit, and narrows the window as the results come.
 * 3. The culprit is reverted straight on the default branch.
 * 4. A revert that conflicts, a culprit that is itself a revert, and a red
 *    that no commit explains ask the owner, and the promoter stops.
 */

/** The view of the range that the red handling needs. */
export type RedView = {
  /** The verified commit: the last commit known green. */
  good: string;
  /** The first-parent commits after `good`, oldest first. */
  commits: Judged[];
  /** The first red commit that no Sprig revert answers yet. */
  red: Judged;
};

const rerunKey = (sha: string, job: string) => `${sha} ${job}`;

async function requestTest(context: Context, sha: string, jobs: string[]) {
  const result = await context.localCi(sha, jobs);
  if (!result.ok) {
    throw new Error(
      `local-ci test ${context.repo} ${sha} ${jobs.join(' ')} failed: ${(result.err || result.out).trim()}`,
    );
  }
}

/** The question for the owner when the promoter stops at `red`. */
function question(view: RedView, why: string) {
  const red = SprigContext.short(view.red.sha);
  return `## Goal

Sprig stopped at ${red}: ${why}. The default branch stays red, and Sprig promotes, releases and deploys nothing until it is green. Production stays at the verified commit ${SprigContext.short(view.good)}.

## Options

A. Revert the change that broke it by hand, and push the revert. B. Fix forward with a landing or a PR. C. When the failure is a flake, run the check again with \`~/.local/share/local-ci/local-ci test <owner>/<repo> ${view.red.sha} <check>\`.

## What each option changes for users

Nothing reaches users until the default branch is green. A brings it back to green fastest. B keeps the change, and takes as long as the fix. C changes nothing when the check passes.

## My pick

A, because it restores a green default branch in one CI run. Read docs/contributing/operations/sprig.md.
`;
}

/** Asks the owner once about the red at `view.red`, and stops the promoter until the branch is green. */
export async function halt(context: Context, state: State, view: RedView, why: string) {
  const title = `Sprig stopped: ${context.trunk} is red at ${SprigContext.short(view.red.sha)}`;
  await context.ask(title, question(view, why));
  state.halt = { red: view.red.sha, reason: why, asked: title };
  delete state.bisect;
  context.log(`Asked the owner: ${why}. Sprig promotes nothing until ${context.trunk} is green.`);
}

/**
 * Narrows `bisect` with the statuses that `commits` carry. Returns the
 * culprit, or null while it waits for local CI.
 */
async function narrow(context: Context, bisect: Bisect, window: Judged[]) {
  for (;;) {
    const goodAt = window.findIndex((commit) => commit.sha === bisect.good);
    const badAt = window.findIndex((commit) => commit.sha === bisect.bad);
    const inside = window.slice(goodAt + 1, badAt + 1).filter((commit) => !commit.trusted);
    if (inside.length <= 1) {
      return inside[0] ?? null;
    }
    const probe =
      window.find((commit) => commit.sha === bisect.probe) ??
      inside[Math.floor((inside.length - 1) / 2)];
    if (!probe) {
      return null;
    }
    const verdict = Checks.verdictSince(
      probe.checks,
      bisect.jobs,
      bisect.probe ? (bisect.since ?? '') : '',
    );
    if (verdict === 'pending') {
      if (bisect.probe === probe.sha) {
        return null;
      }
      await requestTest(context, probe.sha, bisect.jobs);
      bisect.probe = probe.sha;
      bisect.since =
        bisect.jobs
          .map((job) => probe.checks[job]?.at ?? '')
          .toSorted()
          .at(-1) ?? '';
      context.log(
        `Bisect: testing ${bisect.jobs.join(', ')} at ${SprigContext.short(probe.sha)}, the middle of ${inside.length} candidates after ${SprigContext.short(bisect.good)}.`,
      );
      return null;
    }
    context.log(
      `Bisect: ${bisect.jobs.join(', ')} is ${verdict} at ${SprigContext.short(probe.sha)}.`,
    );
    if (verdict === 'red') {
      bisect.bad = probe.sha;
    } else {
      bisect.good = probe.sha;
    }
    delete bisect.probe;
    delete bisect.since;
  }
}

/** What to name the reverted change, and how its owner hears of it. */
async function tellOwner(context: Context, culprit: Judged, revert: { sha: string; why: string }) {
  const url = `https://github.com/${context.repo}/commit/${revert.sha}`;
  const pr = History.pullOf(culprit);
  const branch = culprit.trailers['Sprig-Land'];
  const issue = culprit.trailers['Issue'];
  let change = SprigContext.short(culprit.sha);
  if (pr) {
    change = `#${pr}`;
    await Github.must(context.run, [
      'gh',
      'pr',
      'comment',
      pr,
      '--repo',
      context.repo,
      '--body',
      `Sprig reverted this PR on the default branch in ${url}: ${revert.why}. Fix it, then land or merge it again.`,
    ]);
    context.log(`Commented on #${pr}.`);
  } else if (branch) {
    change = `the landing of ${branch}`;
    context.log(
      `The reverted landing came from ${branch}${issue ? ` for ${issue}` : ''}. Fix it there, then land it again.`,
    );
  }
  try {
    const filed = await Revert.fileTightenIssue(context.run, {
      sha: culprit.sha,
      title: `Tighten risk? ${change} was reverted after it landed`,
      lead: `Sprig reverted ${change} (${SprigContext.short(culprit.sha)}) in ${url}: ${revert.why}.`,
    });
    context.log(`Filed ${filed} to tighten its path.`);
  } catch (error) {
    context.log(
      `Could not file the risk-tighten issue of ${change}: ${SprigContext.reason(error)}`,
    );
  }
}

/** Reverts `culprit`, or asks the owner when Sprig may not revert it. */
async function revertCulprit(
  context: Context,
  state: State,
  view: RedView,
  change: { culprit: Judged; jobs: string[] },
) {
  const { culprit, jobs } = change;
  const what = `${SprigContext.short(culprit.sha)} (${culprit.subject})`;
  if (History.isRevert(culprit)) {
    await halt(context, state, view, `the culprit ${what} is itself a revert`);
    return;
  }
  const why = `${jobs.join(', ')} red at ${view.red.sha}`;
  const outcome = await revertOnMain(context, { culprit, reason: why });
  if (outcome.outcome === 'conflict') {
    await halt(context, state, view, `the revert of ${what} conflicts with a later change`);
    return;
  }
  delete state.bisect;
  context.log(`Reverted ${what} as ${SprigContext.short(outcome.sha)}: ${why}.`);
  await tellOwner(context, culprit, { sha: outcome.sha, why });
}

/** Takes the next step on the red commit `view.red`. */
export async function handleRed(context: Context, state: State, view: RedView) {
  const { red } = view;
  const failed = Checks.failedChecks(red.checks);
  if (failed.length === 0) {
    // A trusted commit is red through its parent, and the parent is handled first.
    return;
  }
  const fresh = failed.filter((check) => !(rerunKey(red.sha, check.name) in state.reruns));
  if (fresh.length > 0) {
    const jobs = fresh.map((check) => check.name);
    await requestTest(context, red.sha, jobs);
    for (const check of fresh) {
      state.reruns[rerunKey(red.sha, check.name)] = check.at;
    }
    context.log(
      `Rerunning ${jobs.join(', ')} at ${SprigContext.short(red.sha)}: one red run can be a flake.`,
    );
    return;
  }
  const jobs = failed
    .filter((check) => check.at > (state.reruns[rerunKey(red.sha, check.name)] ?? ''))
    .map((check) => check.name);
  if (jobs.length === 0) {
    return;
  }
  const upTo = view.commits.slice(0, view.commits.indexOf(red) + 1);
  const reverted = new Set(view.commits.map((commit) => commit.trailers['Sprig-Revert']));
  const window = upTo.filter((commit) => !reverted.has(commit.sha));
  if (!window.some((commit) => !commit.trusted)) {
    await halt(
      context,
      state,
      view,
      `${jobs.join(', ')} failed twice, and no change after ${SprigContext.short(view.good)} explains it`,
    );
    return;
  }
  if (state.bisect?.red !== red.sha) {
    state.bisect = { red: red.sha, jobs, good: view.good, bad: red.sha };
  }
  const culprit = await narrow(context, state.bisect, window);
  if (culprit) {
    await revertCulprit(context, state, view, { culprit, jobs: state.bisect.jobs });
  }
}
