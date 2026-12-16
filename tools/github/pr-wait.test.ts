import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import * as PrWait from '@tools/github/pr-wait';
import type { Result } from '@tools/github/stack';

const head = 'b924d28d357299b47f332fd6882223100f741985';
const older = 'ad839414e71e9450f483c7d73a5d3f76eb7e50df';

/** A commit status, as local CI posts one for each check. */
const local = (context: string, state: string) => ({ __typename: 'StatusContext', context, state });

/** PR 7 as `gh pr view` reads it, at `sha` with `rollup`. */
const view = (rollup: object[], sha = head): Partial<Result> => ({
  out: JSON.stringify({
    number: 7,
    url: 'https://github.com/eggdev/clutch/pull/7',
    state: 'OPEN',
    headRefOid: sha,
    headRefName: 'clutch/cl-1-x',
    baseRefName: 'main',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    statusCheckRollup: rollup,
  }),
});

/** PR 7 as the one GraphQL query of each tick reads it. */
const light = (rollup: object[], sha = head): Partial<Result> => ({
  out: JSON.stringify({
    data: {
      repository: {
        pullRequest: {
          headRefOid: sha,
          headRefName: 'clutch/cl-1-x',
          commits: { nodes: [{ commit: { statusCheckRollup: { contexts: { nodes: rollup } } } }] },
        },
      },
    },
  }),
});

const pending = [local('validate', 'PENDING')];
const green = [local('validate', 'SUCCESS')];

/** PR 7, whose full reads give `views` in turn and whose GraphQL reads give `lights` in turn. */
const pr = (views: Partial<Result>[], lights: Partial<Result>[] = []) =>
  FakeRun.fake([
    ['gh pr view 7', views],
    ['gh api repos/{owner}/{repo}/rules/branches/main', { out: '["validate"]' }],
    ['gh api graphql', lights],
    FakeRun.commentsOf('7'),
  ]);

const reads = (calls: string[]) => ({
  full: calls.filter((call) => call.startsWith('gh pr view 7')).length,
  light: calls.filter((call) => call.startsWith('gh api graphql')).length,
});

test('a wait pauses a minute, then twice as long each time, and reads one GraphQL query per tick', async () => {
  const gh = pr(
    [view(pending), view(green)],
    [light(pending), light(pending), light(pending), light(pending), light(green)],
  );
  const clock = FakeRun.fakeClock();
  const pauses: number[] = [];
  const { sleep } = clock;
  clock.sleep = (ms) => {
    pauses.push(ms);
    return sleep(ms);
  };
  const { status, code } = await PrWait.waitForChecks(gh.run, '7', clock, { timeout: 3_600_000 });
  expect(code).toBe(0);
  expect(status.ready).toBe(true);
  expect(pauses).toEqual([PrWait.firstPause, 120_000, 240_000, PrWait.lastPause, PrWait.lastPause]);
  expect(pauses.every((ms) => ms >= 60_000)).toBe(true);
  // The full status only at the start and once nothing holds the merge.
  expect(reads(gh.calls)).toEqual({ full: 2, light: 5 });
});

test('a check that is not required, such as journeys after the merge, is never waited for', async () => {
  const gh = pr([view([...green, local('journeys', 'PENDING'), local('sast', 'FAILURE')])]);
  const clock = FakeRun.fakeClock();
  const { status, code } = await PrWait.waitForChecks(gh.run, '7', clock, { timeout: 1_800_000 });
  expect(code).toBe(0);
  expect(clock.slept).toBe(0);
  expect(status.counts).toEqual({ pass: 1, fail: 0, pending: 0 });
  expect(status.others.map((check) => `${check.name} ${check.state}`)).toEqual([
    'journeys pending',
    'sast fail',
  ]);
  expect(reads(gh.calls)).toEqual({ full: 1, light: 0 });
});

test('a wait at the timeout reads the full status again and exits 2', async () => {
  const gh = pr([view(pending)], [light(pending)]);
  const clock = FakeRun.fakeClock();
  const { code } = await PrWait.waitForChecks(gh.run, '7', clock, { timeout: 200_000 });
  expect(code).toBe(2);
  // 60 s, 120 s, then the 20 s left to the timeout.
  expect(clock.slept).toBe(200_000);
  expect(reads(gh.calls)).toEqual({ full: 2, light: 3 });
});

test('a wait from a checkout holds until GitHub shows the pushed head', async () => {
  const gh = pr([view(green, older), view(green)], [light(green, older), light(green)]);
  const clock = FakeRun.fakeClock();
  const checkout = { branch: 'clutch/cl-1-x', sha: head };
  const { status, code } = await PrWait.waitForChecks(gh.run, '7', clock, {
    timeout: 1_800_000,
    local: checkout,
  });
  expect(code).toBe(0);
  expect(status.head).toBe(head);
  expect(clock.slept).toBe(PrWait.firstPause + 120_000);
});
