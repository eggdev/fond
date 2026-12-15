import path from 'node:path';

import * as AutoMerge from '@tools/github/auto-merge';
import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import * as ContractBreaks from '@tools/github/contract-breaks';
import * as Github from '@tools/github/github';
import * as MajorChange from '@tools/github/major-change';
import type { Run } from '@tools/github/stack';
import { visibleChange } from '@tools/github/visible-change';

type State = 'pass' | 'fail' | 'pending' | 'skipped';
export type Check = { name: string; state: State; url: string };

export type Rollup = {
  __typename?: string;
  name?: string;
  context?: string;
  status?: string;
  conclusion?: string;
  state?: string;
  detailsUrl?: string;
  targetUrl?: string;
};

const failed = new Set([
  'FAILURE',
  'TIMED_OUT',
  'CANCELLED',
  'ACTION_REQUIRED',
  'STARTUP_FAILURE',
  'ERROR',
]);

/** One entry of `statusCheckRollup`: a check run or a commit status. */
export function checkOf(item: Rollup): Check {
  const name = item.name ?? item.context ?? '?';
  const url = item.detailsUrl ?? item.targetUrl ?? '';
  const result = item.__typename === 'StatusContext' ? item.state : item.conclusion;
  if (item.__typename !== 'StatusContext' && item.status !== 'COMPLETED') {
    return { name, state: 'pending', url };
  }
  if (result === 'SUCCESS' || result === 'NEUTRAL') {
    return { name, state: 'pass', url };
  }
  if (result === 'SKIPPED') {
    return { name, state: 'skipped', url };
  }
  return { name, state: failed.has(result ?? '') ? 'fail' : 'pending', url };
}

const root = path.resolve(import.meta.dir, '../..');

/**
 * The checks that hold a merge, of `checks`: each required check of the base
 * branch, pending until it starts. Any other check, such as one that runs on
 * main after the merge, shows in `pr status` and holds nothing.
 */
export function gateChecks(checks: ReadonlyArray<Check>, required: ReadonlyArray<string>) {
  const listed = required.map(
    (name) =>
      checks.find((check) => check.name === name) ?? { name, state: 'pending' as State, url: '' },
  );
  return { required: listed, gate: listed };
}

/** The default owner in CODEOWNERS: the owner of the `*` rule, else the login that the file names most. */
function codeownersDefault(text: string) {
  const counts = new Map<string, number>();
  let star: string | undefined;
  for (const line of text.split('\n')) {
    const [pattern, ...owners] = line.replace(/#.*$/u, '').trim().split(/\s+/u);
    const people = owners
      .filter((owner) => owner.startsWith('@') && !owner.includes('/'))
      .map((owner) => owner.slice(1));
    if (!pattern || people.length === 0) {
      continue;
    }
    if (pattern === '*') {
      star = people[0];
    }
    for (const person of people) {
      counts.set(person, (counts.get(person) ?? 0) + 1);
    }
  }
  return star ?? [...counts].toSorted((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * The owner whose approval lifts holds: `automerge.owner`
 * in clutch.yaml, else the default owner in .github/CODEOWNERS. Tools may not
 * import from apps, so this reads only those two places.
 */
export async function ownerLogin(): Promise<string | undefined> {
  const config = Bun.file(path.join(root, 'clutch.yaml'));
  if (await config.exists()) {
    const { automerge } = (Bun.YAML.parse(await config.text()) ?? {}) as {
      automerge?: { owner?: unknown };
    };
    if (typeof automerge?.owner === 'string' && automerge.owner.trim()) {
      return automerge.owner.trim().replace(/^@/u, '');
    }
  }
  const codeowners = Bun.file(path.join(root, '.github/CODEOWNERS'));
  return (await codeowners.exists()) ? codeownersDefault(await codeowners.text()) : undefined;
}

/** The status checks that the rules of `branch` require. None when the token cannot read them. */
async function requiredChecks(run: Run, branch: string) {
  const result = await run([
    'gh',
    'api',
    `repos/{owner}/{repo}/rules/branches/${branch}`,
    '--jq',
    '[.[] | .parameters.required_status_checks[]?.context]',
  ]);
  return result.ok ? (JSON.parse(result.out || '[]') as string[]) : [];
}

/** The verdict of a dry-run comment. */
const verdict = (body: string) => (/would not auto-merge/u.test(body) ? 'would not' : 'would');

type IssueComment = { id: number; url: string; body: string; login: string };

/** The comments on PR `number`, oldest first. */
async function issueComments(run: Run, number: string): Promise<IssueComment[]> {
  const out = await Github.must(run, [
    'gh',
    'api',
    '--paginate',
    `repos/{owner}/{repo}/issues/${number}/comments?per_page=100`,
    '--jq',
    '.[] | {id, url: .html_url, body, login: .user.login}',
  ]);
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as IssueComment);
}

/** Everything a person or an agent asks before a merge, in one read. */
export async function prStatus(run: Run, number: string) {
  const out = await Github.must(run, [
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'number,url,state,headRefOid,headRefName,baseRefName,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,body',
  ]);
  const pr = JSON.parse(out) as {
    number: number;
    url: string;
    state: string;
    headRefOid: string;
    headRefName?: string;
    baseRefName: string;
    /** APPROVED, CHANGES_REQUESTED or REVIEW_REQUIRED, or empty when no review is required. */
    reviewDecision?: string;
    mergeable: string;
    mergeStateStatus: string;
    statusCheckRollup: Rollup[] | null;
    body?: string;
  };
  const checks = (pr.statusCheckRollup ?? []).map(checkOf);
  const names = await requiredChecks(run, pr.baseRefName);
  // A required check that has not started yet is pending.
  const { required, gate } = gateChecks(checks, names);
  const all = [...checks, ...required.filter((check) => !checks.includes(check))];
  const posted = await issueComments(run, number);
  const dryRun = posted.findLast((note) =>
    note.body.includes(AutoMergeRules.marker(pr.headRefOid)),
  );
  const count = (state: State) => gate.filter((check) => check.state === state).length;
  // A rule such as a code-owner review can still hold the merge after every check passes.
  // A ruleset's code-owner review leaves reviewDecision empty, but GitHub
  // still reports the merge state as BLOCKED.
  const review =
    pr.reviewDecision || (pr.mergeStateStatus === 'BLOCKED' ? 'BLOCKED by a rule' : '');
  const approved = review === '' || review === 'APPROVED';
  // What the merge judge holds for the owner, as auto-merge reads it. The owner's approval of the head lifts it.
  const changed = await AutoMerge.changedFiles(run, '{owner}/{repo}', number);
  const breaks = await ContractBreaks.contractBreaks(run, '{owner}/{repo}', changed, pr.headRefOid);
  const major = await MajorChange.majorChange(run, '{owner}/{repo}', number, changed);
  const holds = [...breaks, ...major];
  const { screens, proposals } = await visibleChange(run, pr, changed);
  const lifted =
    holds.length === 0 ||
    (await AutoMerge.ownerApproved(
      run,
      '{owner}/{repo}',
      number,
      pr.headRefOid,
      await ownerLogin(),
    ));
  const readyBeforeOwner =
    pr.state === 'OPEN' &&
    pr.mergeable === 'MERGEABLE' &&
    count('fail') === 0 &&
    count('pending') === 0 &&
    required.every((check) => check.state === 'pass' || check.state === 'skipped') &&
    approved &&
    screens.refuse === undefined &&
    proposals.refuse === undefined;
  const ready = readyBeforeOwner && lifted;
  return {
    number: pr.number,
    url: pr.url,
    state: pr.state,
    head: pr.headRefOid,
    headRef: pr.headRefName ?? '',
    base: pr.baseRefName,
    mergeable: pr.mergeable,
    mergeState: pr.mergeStateStatus,
    required,
    checks: all,
    /** The required checks: what `pr wait` waits for and `pr merge` needs green. */
    counts: { pass: count('pass'), fail: count('fail'), pending: count('pending') },
    /** The checks that hold nothing, such as the checks that run on main after the merge. */
    others: all.filter((check) => !gate.includes(check)),
    review: review || 'none required',
    contractBreaks: breaks,
    major,
    screens,
    proposals,
    dryRun: dryRun ? verdict(dryRun.body) : null,
    ready,
    /** Ready but for the holds that the owner lifts: a contract break or a major change. */
    readyBeforeOwner,
  };
}

export type PrStatus = Awaited<ReturnType<typeof prStatus>>;

function screensLine(screens: PrStatus['screens']) {
  if (screens.visible === 0) {
    return 'no user-visible file changed';
  }
  if (screens.gate === 'off') {
    return 'not checked (gate off)';
  }
  const earlier =
    screens.shows === undefined
      ? 'shown for this head'
      : `shown for ${screens.shows.slice(0, 7)}, an earlier head: no file a user can see changed since`;
  const shown = screens.none === undefined ? earlier : `none (${screens.none})`;
  return `${screens.refuse ?? screens.notice ?? shown} (gate ${screens.gate})`;
}

function directionLine(proposals: PrStatus['proposals'], screens: PrStatus['screens']) {
  if (proposals.visible === 0) {
    return 'no user-visible file changed';
  }
  if (proposals.gate === 'off') {
    return 'not checked (gate off)';
  }
  if (screens.none !== undefined) {
    return `none needed, no visible effect (gate ${proposals.gate})`;
  }
  const named = proposals.routine
    ? `routine (${proposals.routine})`
    : `${proposals.proposal?.file ?? ''}${proposals.proposal?.letter ? ` (adopted ${proposals.proposal.letter.toUpperCase()})` : ''}`;
  return `${proposals.refuse ?? proposals.notice ?? named} (gate ${proposals.gate})`;
}

/** The status as a short block. */
export function renderStatus(status: PrStatus) {
  const failing = status.checks
    .filter((check) => check.state === 'fail' && !status.others.includes(check))
    .map((check) => check.name);
  return [
    `PR #${status.number} ${status.url}`,
    `Head ${status.head.slice(0, 7)} into ${status.base}. ${status.state}, ${status.mergeable} (${status.mergeState}).`,
    `Required: ${status.required.map((check) => `${check.name} ${check.state}`).join(', ') || 'none'}`,
    `Checks: ${status.counts.pass} pass, ${status.counts.fail} fail, ${status.counts.pending} pending${failing.length > 0 ? ` (failed: ${failing.join(', ')})` : ''}`,
    ...(status.others.length > 0
      ? [`Not required: ${status.others.map((check) => `${check.name} ${check.state}`).join(', ')}`]
      : []),
    `Review decision: ${status.review}.`,
    `Screens: ${screensLine(status.screens)}`,
    `Direction: ${directionLine(status.proposals, status.screens)}`,
    ...(status.contractBreaks.length > 0
      ? [`Contract breaks: ${status.contractBreaks.join(', ')}. The owner agrees to a break.`]
      : []),
    ...(status.major.length > 0
      ? [`Major change: ${status.major.join(', and ')}. The owner signs off a major change.`]
      : []),
    `Dry run: ${status.dryRun ? `${status.dryRun} auto-merge at ${status.head.slice(0, 7)}` : 'no verdict for this head'}`,
    `Ready to merge: ${status.ready ? 'yes' : 'no'}`,
  ].join('\n');
}
