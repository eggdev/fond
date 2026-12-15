import * as FakeRun from '@tools/github/fake-run';
import type { Reviewed } from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';

/** The head of PR 17 in the merge tests. */
export const headSha = 'a3ad000000000000000000000000000000000000';

/** The local CI login's statuses on `sha`: `validate` in `state`. */
export const statusesOf = (state: string) =>
  JSON.stringify({ id: 1, context: 'validate', state, creator: 'eggdev' });

/** PR `number` as every `gh pr view` reads it: open, mergeable, at `sha`. */
export const openPr = (
  number: string,
  sha: string,
  fields: object = {},
): [string, Partial<Result>] => [
  `gh pr view ${number}`,
  {
    out: JSON.stringify({
      number: Number(number),
      url: `https://github.com/acme/shop/pull/${number}`,
      state: 'OPEN',
      baseRefName: 'main',
      headRefName: 'cl-027',
      headRefOid: sha,
      mergeable: 'MERGEABLE',
      mergeStateStatus: 'CLEAN',
      reviewDecision: '',
      reviewRequests: [],
      latestReviews: [],
      statusCheckRollup: [],
      ...fields,
    }),
  },
];

/** The local CI login's statuses on `sha` for PR 17, as merge reads them. */
export const trusted = (sha: string, state = 'success'): [string, Partial<Result>][] => [
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
  ['gh api user', { out: 'eggdev\n' }],
  ['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }],
  [`gh api --paginate repos/acme/shop/commits/${sha}/statuses`, { out: statusesOf(state) }],
  FakeRun.commentsOf('17'),
];

/** A merge of PR 17 at `headSha`, and the reviews that the owner has left. */
export function mergingWithFinding(
  reviews: Reviewed[],
  first: [string, Partial<Result> | Partial<Result>[]][] = [],
) {
  return FakeRun.fake([
    ...first,
    ...trusted(headSha),
    FakeRun.trunk,
    ['gh pr view 17 --json mergeCommit', { out: 'm3rge' }],
    openPr('17', headSha),
    ['gh pr list --state open --base cl-027', { out: '[]' }],
    FakeRun.reviewsOf('17', ...reviews),
  ]);
}

/** Runs `pr merge` and keeps what it printed. */
export async function printing(run: () => Promise<number>) {
  const printed: string[] = [];
  const { log } = console;
  console.log = (line: string) => printed.push(line);
  try {
    return { code: await run(), printed };
  } finally {
    console.log = log;
  }
}
