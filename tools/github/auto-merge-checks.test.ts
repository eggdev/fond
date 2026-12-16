import { expect, test } from 'bun:test';

import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import * as FakeRun from '@tools/github/fake-run';

const sha = 'c0ffee0000000000000000000000000000000000';
const jsonLines = (items: object[]) => items.map((item) => JSON.stringify(item)).join('\n');

/** The statuses and check runs of `sha`, as the two REST lists give them. */
const commit = (statuses: object[], runs: object[]) =>
  FakeRun.fake([
    [`gh api --paginate repos/acme/shop/commits/${sha}/statuses`, { out: jsonLines(statuses) }],
    [`gh api --paginate repos/acme/shop/commits/${sha}/check-runs`, { out: jsonLines(runs) }],
  ]);

const actions = (name: string, conclusion: string | null, at: string, status = 'completed') => ({
  name,
  status,
  conclusion,
  app: 'github-actions',
  at,
});

test('a check run of the GitHub Actions app counts, and one of another app does not', async () => {
  const gh = commit(
    [],
    [
      actions('validate', 'success', '2026-12-09T10:00:00Z'),
      { ...actions('journeys', 'success', '2026-12-09T10:00:00Z'), app: 'someone-else' },
      actions('sast', 'skipped', '2026-12-09T10:00:00Z'),
      actions('secrets', null, '2026-12-09T10:00:00Z', 'in_progress'),
      actions('commits', 'cancelled', '2026-12-09T10:00:00Z'),
    ],
  );
  const names = ['validate', 'journeys', 'sast', 'secrets', 'commits'];
  expect(await AutoMergeChecks.checkConclusions(gh.run, 'acme/shop', sha, names, 'eggdev')).toEqual(
    {
      validate: 'success',
      journeys: 'missing',
      // A skipped run ran nothing, so it proves nothing.
      sast: 'skipped',
      secrets: 'pending',
      commits: 'error',
    },
  );
});

test('of several Actions runs of one check, such as a rerun, the newest counts', async () => {
  const gh = commit(
    [],
    [
      actions('validate', 'success', '2026-12-09T12:00:00Z'),
      actions('validate', 'failure', '2026-12-09T10:00:00Z'),
    ],
  );
  expect(
    await AutoMergeChecks.checkConclusions(gh.run, 'acme/shop', sha, ['validate'], 'eggdev'),
  ).toEqual({
    validate: 'success',
  });
});

test('for one check, the newer of an Actions run and a local CI status counts', async () => {
  const gh = commit(
    [
      {
        id: 7,
        context: 'journeys',
        state: 'success',
        creator: 'eggdev',
        at: '2026-12-09T11:00:00Z',
      },
      {
        id: 8,
        context: 'validate',
        state: 'success',
        creator: 'eggdev',
        at: '2026-12-09T09:00:00Z',
      },
      { id: 9, context: 'sast', state: 'success', creator: 'mallory', at: '2026-12-09T12:00:00Z' },
    ],
    [
      actions('journeys', 'failure', '2026-12-09T10:00:00Z'),
      actions('validate', 'failure', '2026-12-09T10:00:00Z'),
      actions('sast', 'failure', '2026-12-09T10:00:00Z'),
    ],
  );
  // A rerun of journeys on local CI passed after the Actions run failed.
  expect(
    await AutoMergeChecks.checkConclusions(
      gh.run,
      'acme/shop',
      sha,
      ['journeys', 'validate', 'sast'],
      'eggdev',
    ),
  ).toEqual({ journeys: 'success', validate: 'failure', sast: 'failure' });
});
