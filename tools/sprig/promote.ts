import * as Github from '@tools/github/github';
import * as MainChecks from '@tools/github/main-checks';
import * as Publish from '@tools/release/publish';
import * as SprigChecks from '@tools/sprig/checks';
import type { Checks, Verdict } from '@tools/sprig/checks';
import { sprigOf } from '@tools/sprig/config';
import type { Sprig } from '@tools/sprig/config';
import type { Context, Judged } from '@tools/sprig/context';
import * as SprigContext from '@tools/sprig/context';
import * as History from '@tools/sprig/history';
import type { Commit } from '@tools/sprig/history';
import * as Red from '@tools/sprig/red';
import * as SprigState from '@tools/sprig/state';
import type { State } from '@tools/sprig/state';
import { parse } from 'yaml';

/**
 * The Sprig promoter. Agents land changes straight on the default branch,
 * and local CI checks each new tip after the landing. The promoter moves the
 * verified branch forward to the newest commit whose required checks all
 * passed, deploys that commit, and releases when the verified branch catches
 * up with the default branch. A red commit gets a rerun, then a bisect, then
 * a revert. See docs/contributing/operations/sprig.md.
 *
 * One `tick` reads the state on GitHub, takes each step that is due, and
 * returns. It never waits for CI, so it is safe to run again at any time.
 */

/** How long the default branch may stay red before the promoter asks the owner. */
const redLimit = 60 * 60 * 1000;

/** How many commits of the default branch the promoter reads to create the verified branch. */
const createDepth = 50;

/**
 * The verdict of each commit of `range`, oldest first. A trusted commit with
 * no verdict of its own takes its parent's. The verified commit before the
 * range is green.
 */
function judge(range: Commit[], checks: Map<string, Checks>): Judged[] {
  let parent: Verdict = 'green';
  const judged = range.map((commit) => {
    const own = SprigChecks.verdictOf(checks.get(commit.sha) ?? {});
    const verdict = commit.trusted && own === 'pending' ? parent : own;
    parent = verdict;
    return { ...commit, checks: checks.get(commit.sha) ?? {}, own, verdict, excused: false };
  });
  let answered = false;
  for (const commit of judged.toReversed()) {
    commit.excused = answered && commit.verdict === 'red';
    answered ||= Boolean(commit.trailers['Sprig-Revert']);
  }
  return judged;
}

/**
 * The newest green commit with no red before it. A Sprig revert answers each
 * red before it, so a green commit after the revert can move up.
 */
function promotionTarget(judged: Judged[]) {
  let blocked = false;
  let target: Judged | undefined;
  for (const commit of judged) {
    if (commit.trailers['Sprig-Revert']) {
      blocked = false;
    }
    if (commit.verdict === 'red') {
      blocked = true;
    }
    if (commit.verdict === 'green' && !blocked) {
      target = commit;
    }
  }
  return target;
}

const git = (context: Context, ...args: string[]) =>
  Github.must(context.run, ['git', '-C', context.root, ...args]);

/** The text of the clutch.yaml of `sha`, or null. */
async function yamlAt(context: Context, sha: string) {
  const shown = await context.run(['git', '-C', context.root, 'show', `${sha}:clutch.yaml`]);
  return shown.ok ? shown.out : null;
}

/** The verified branch's tip on origin, fetched, or null when the branch does not exist. */
async function verifiedTip(context: Context, branch: string) {
  const listed = await git(context, 'ls-remote', '--heads', 'origin', `refs/heads/${branch}`);
  const sha = listed.split(/\s/u)[0];
  if (!sha) {
    return null;
  }
  await git(
    context,
    'fetch',
    '--quiet',
    'origin',
    `+refs/heads/${branch}:refs/remotes/origin/${branch}`,
  );
  return sha;
}

/** Moves `branch` on origin to `sha`. The push is never forced, so the branch only moves forward. */
async function pushBranch(context: Context, branch: string, sha: string) {
  const pushed = await context.run(
    Publish.ghGit('-C', context.root, 'push', '--quiet', 'origin', `${sha}:refs/heads/${branch}`),
  );
  if (!pushed.ok) {
    throw new Error(
      `The push of ${SprigContext.short(sha)} to ${branch} failed: ${(pushed.err || pushed.out).trim()}`,
    );
  }
}

/** Creates the verified branch at the newest commit whose checks of main all passed. */
async function createVerified(context: Context, branch: string, tip: string, names: string[]) {
  const listed = await git(
    context,
    'rev-list',
    '--first-parent',
    `--max-count=${createDepth}`,
    tip,
  );
  const shas = listed.split('\n').filter(Boolean);
  const checks = await SprigChecks.readChecks(
    context.run,
    context.repo,
    shas,
    names,
    context.login,
  );
  const green = shas.find((sha) => SprigChecks.verdictOf(checks.get(sha) ?? {}) === 'green');
  if (!green) {
    context.log(
      `No commit among the last ${createDepth} of ${context.trunk} has each check of main green from ${context.login}, so ${branch} waits.`,
    );
    return;
  }
  await pushBranch(context, branch, green);
  context.log(
    `Created ${branch} at ${SprigContext.short(green)}, the newest commit of ${context.trunk} whose checks all passed.`,
  );
}

/**
 * Releases and deploys the new verified commit `target`. The release runs
 * only on quiet green: when the verified commit is the tip of the default
 * branch. A release at a verified commit that lags behind the tip would
 * fold in the changesets of commits that no check has passed yet, and its
 * binaries would hold their code. The release commit changes only release
 * output, so the next tick promotes it with no CI run and deploys it.
 */
async function ship(context: Context, target: Judged, tip: string) {
  if (target.sha === tip && !target.trusted) {
    try {
      const released = await context.release(target.sha);
      if (released.outcome === 'released' || released.outcome === 'tracker') {
        context.log(`The deploy waits for the release commit, which the next tick promotes.`);
        return;
      }
    } catch (error) {
      context.log(
        `The release failed: ${SprigContext.reason(error)}. To release by hand, run \`bun run release\`.`,
      );
    }
  }
  const yaml = await yamlAt(context, target.sha);
  if (!yaml || !(parse(yaml) as { deploy?: unknown } | null)?.deploy) {
    return;
  }
  const code = await context.deploy(target.sha);
  context.log(
    code === 0
      ? `Deployed ${SprigContext.short(target.sha)}.`
      : `The deploy of ${SprigContext.short(target.sha)} failed with exit code ${code}. Read the lines above.`,
  );
}

/** A red commit that no Sprig revert answers yet. */
const unanswered = (commit: Judged) => commit.verdict === 'red' && !commit.excused;

/** Forgets the reruns and the bisect of commits that left the range. */
function prune(state: State, judged: Judged[]) {
  const shas = new Set(judged.map((commit) => commit.sha));
  state.reruns = Object.fromEntries(
    Object.entries(state.reruns).filter(([key]) => shas.has(key.split(' ')[0] ?? '')),
  );
  if (state.bisect && !shas.has(state.bisect.red)) {
    delete state.bisect;
  }
  if (!judged.some((commit) => commit.verdict === 'red')) {
    delete state.redSince;
  }
}

/** The range after the verified commit, judged. Null when the promoter has nothing to read. */
async function read(context: Context) {
  const { trunk } = context;
  await git(
    context,
    'fetch',
    '--quiet',
    'origin',
    `+refs/heads/${trunk}:refs/remotes/origin/${trunk}`,
  );
  const tip = await git(context, 'rev-parse', `refs/remotes/origin/${trunk}`);
  const sprig = sprigOf(await yamlAt(context, tip));
  if (!sprig) {
    return { kind: 'off' as const, tip };
  }
  // A PR needs only its required checks. The checks that run after the merge verify main too.
  const names = await MainChecks.mainChecks(context.run, context.repo, trunk, sprig.mainChecks);
  if (names.length === 0) {
    return { kind: 'unchecked' as const, tip, sprig };
  }
  const verified = await verifiedTip(context, sprig.verified);
  if (!verified) {
    return { kind: 'missing' as const, tip, sprig, names };
  }
  const ancestor = await context.run([
    'git',
    '-C',
    context.root,
    'merge-base',
    '--is-ancestor',
    verified,
    tip,
  ]);
  if (!ancestor.ok) {
    return { kind: 'diverged' as const, tip, sprig, verified };
  }
  const range = await History.firstParents(context.run, context.root, verified, tip);
  const checks = await SprigChecks.readChecks(
    context.run,
    context.repo,
    range.map((commit) => commit.sha),
    names,
    context.login,
  );
  return { kind: 'range' as const, tip, sprig, verified, judged: judge(range, checks) };
}

/** The steps of one tick on a read range. */
async function advance(
  context: Context,
  state: State,
  view: { tip: string; sprig: Sprig; verified: string; judged: Judged[] },
) {
  const { tip, sprig, judged } = view;
  prune(state, judged);
  if (judged.length === 0) {
    return;
  }
  const now = context.clock.now();
  if (judged.some((commit) => commit.verdict === 'red')) {
    state.redSince ??= now;
  }
  let target = promotionTarget(judged);
  if (state.halt) {
    const last = judged.at(-1);
    if (last?.verdict !== 'green') {
      return;
    }
    context.log(
      `${context.trunk} is green again at ${SprigContext.short(last.sha)}. Sprig resumes.`,
    );
    delete state.halt;
    target = last;
  }
  let good = view.verified;
  if (target) {
    await pushBranch(context, sprig.verified, target.sha);
    const count = judged.indexOf(target) + 1;
    context.log(
      `Promoted ${sprig.verified} to ${SprigContext.short(target.sha)} (${target.subject}), ${count} commit${count === 1 ? '' : 's'} on.`,
    );
    good = target.sha;
    await ship(context, target, tip);
  }
  const rest = judged.slice(target ? judged.indexOf(target) + 1 : 0);
  // A probe of the open bisect can turn red before the red it bisects. That red belongs to the bisect.
  const red =
    rest.find((commit) => commit.sha === state.bisect?.red && unanswered(commit)) ??
    rest.find(unanswered);
  const firstRed = rest.find((commit) => commit.verdict === 'red');
  if (state.redSince !== undefined && now - state.redSince > redLimit && firstRed) {
    await Red.halt(
      context,
      state,
      { good, commits: rest, red: firstRed },
      `${context.trunk} has been red for over 60 minutes`,
    );
    return;
  }
  if (red) {
    await Red.handleRed(context, state, { good, commits: rest, red });
  }
}

/** One promoter tick: read, promote, deploy, release and handle a red, each when it is due. Returns true when active. */
export async function tick(context: Context): Promise<boolean> {
  const file = await SprigState.stateFile(context.run, context.root);
  const state = await SprigState.readState(file);
  try {
    const view = await read(context);
    switch (view.kind) {
      case 'off': {
        context.log(
          `Sprig is off in clutch.yaml on ${context.trunk}, so the promoter does nothing.`,
        );
        return false;
      }
      case 'unchecked': {
        context.log(
          `${context.trunk} requires no status checks, so nothing proves a commit. The promoter does nothing.`,
        );
        return false;
      }
      case 'missing': {
        await createVerified(context, view.sprig.verified, view.tip, view.names);
        return true;
      }
      case 'diverged': {
        context.log(
          `origin/${view.sprig.verified} (${SprigContext.short(view.verified)}) is not on ${context.trunk}, so the promoter does nothing. Move it to a commit of ${context.trunk} by hand.`,
        );
        return false;
      }
      case 'range': {
        await advance(context, state, view);
        return view.judged.length > 0;
      }
    }
  } finally {
    await SprigState.writeState(file, state);
  }
}

/** What `sprig status` prints: the verified and default branch tips, each commit's verdict and the open steps. */
export async function status(context: Context) {
  const view = await read(context);
  const lines = [`${context.trunk}: ${SprigContext.short(view.tip)}`];
  if (view.kind === 'off') {
    return [...lines, 'Sprig is off in clutch.yaml.'];
  }
  if (view.kind === 'unchecked') {
    return [...lines, `${context.trunk} requires no status checks.`];
  }
  if (view.kind === 'missing') {
    return [...lines, `${view.sprig.verified}: does not exist yet. The next tick creates it.`];
  }
  lines.push(`${view.sprig.verified}: ${SprigContext.short(view.verified)}`);
  if (view.kind === 'diverged') {
    return [...lines, `${view.sprig.verified} is not on ${context.trunk}.`];
  }
  if (view.judged.length === 0) {
    lines.push(`${view.sprig.verified} is at the tip of ${context.trunk}.`);
  }
  for (const commit of view.judged) {
    const failed = Object.entries(commit.checks)
      .filter(([, check]) => check.state !== 'success')
      .map(([name, check]) => `${name} ${check.state}`);
    const tags = [
      commit.trusted ? 'trusted' : '',
      commit.excused ? 'reverted later' : '',
      failed.length > 0 ? failed.join(', ') : '',
    ].filter(Boolean);
    lines.push(
      `  ${SprigContext.short(commit.sha)} ${commit.verdict.padEnd(7)} ${commit.subject}${tags.length > 0 ? ` [${tags.join('; ')}]` : ''}`,
    );
  }
  const state = await SprigState.readState(await SprigState.stateFile(context.run, context.root));
  if (state.bisect) {
    const { bisect } = state;
    lines.push(
      `Bisect of ${bisect.jobs.join(', ')} red at ${SprigContext.short(bisect.red)}: good ${SprigContext.short(bisect.good)}, bad ${SprigContext.short(bisect.bad)}${bisect.probe ? `, testing ${SprigContext.short(bisect.probe)}` : ''}.`,
    );
  }
  for (const key of Object.keys(state.reruns)) {
    const [sha = '', job] = key.split(' ');
    lines.push(`Rerun asked: ${job} at ${SprigContext.short(sha)}.`);
  }
  if (state.halt) {
    lines.push(`Stopped: ${state.halt.reason}. Asked the owner: "${state.halt.asked}".`);
  }
  return lines;
}
