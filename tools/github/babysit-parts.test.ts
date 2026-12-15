import { expect, test } from 'bun:test';

import * as BabysitAnswer from '@tools/github/babysit-answer';
import type { Answer } from '@tools/github/babysit-answer';
import type { Item } from '@tools/github/babysit-log';
import * as BabysitOwner from '@tools/github/babysit-owner';
import * as BabysitRead from '@tools/github/babysit-read';
import * as FakeRun from '@tools/github/fake-run';

test('a cancelled check is not red, and the log is found among the oldest comments', async () => {
  const log = `## Babysit log\n\n<!-- clutch-babysit-log${JSON.stringify({ version: 1, answered: [5], rounds: [] })}-->`;
  const graph = JSON.stringify({
    data: {
      repository: {
        pullRequest: {
          number: 7,
          url: 'u',
          isDraft: false,
          state: 'OPEN',
          isCrossRepository: false,
          headRefOid: 'abc',
          headRefName: 'clutch/cl-1-x',
          baseRefName: 'main',
          mergeable: 'MERGEABLE',
          author: { login: 'eggdev-clutch-bot', __typename: 'Bot' },
          labels: { nodes: [] },
          commits: {
            nodes: [
              {
                commit: {
                  statusCheckRollup: {
                    contexts: {
                      nodes: [
                        {
                          __typename: 'CheckRun',
                          name: 'sweep',
                          conclusion: 'CANCELLED',
                          status: 'COMPLETED',
                          detailsUrl: '',
                        },
                        {
                          __typename: 'CheckRun',
                          name: 'validate',
                          conclusion: 'FAILURE',
                          status: 'COMPLETED',
                          detailsUrl: '',
                        },
                      ],
                    },
                  },
                },
              },
            ],
          },
          reviewThreads: {
            nodes: [
              {
                id: 'T1',
                isResolved: false,
                isOutdated: false,
                path: 'a.ts',
                line: 1,
                comments: {
                  nodes: [
                    {
                      databaseId: 2,
                      author: { login: 'renovate', __typename: 'Bot' },
                      body: 'owner: weaker check',
                      createdAt: 'x',
                      url: '',
                    },
                    {
                      databaseId: 3,
                      author: { login: 'eggdev', __typename: 'User' },
                      body: 'Why?',
                      createdAt: 'x',
                      url: '',
                    },
                  ],
                },
              },
            ],
          },
          oldest: {
            nodes: [
              { databaseId: 1, author: { login: 'app/bot' }, body: log, createdAt: 'x', url: '' },
            ],
          },
          comments: {
            nodes: [
              { databaseId: 1, author: { login: 'app/bot' }, body: log, createdAt: 'x', url: '' },
            ],
          },
          reviews: { nodes: [] },
        },
      },
    },
  });
  const { run } = FakeRun.fake([
    ['gh api graphql -F', { out: graph }],
    ['gh api repos/acme/shop/compare', { out: '0' }],
  ]);
  const read = await BabysitRead.readPr(run, 'acme/shop', 7, 'eggdev');
  expect(read.failed.map((c) => c.name)).toEqual(['validate']);
  expect(read.authorIsBot).toBe(true);
  expect(read.logId).toBe(1);
  expect(read.log.answered).toEqual([5]);
  expect(read.comments.length).toBe(1);
  // GitHub's GraphQL API gives a bot's login with no "[bot]", so the read adds it, as the REST API writes it.
  expect(read.threads[0]?.comments.map((c) => c.author)).toEqual(['renovate[bot]', 'eggdev']);
});

test('the owner is asked only when nothing but the approval is left', () => {
  const status = {
    counts: { pass: 6, fail: 0, pending: 0 },
    mergeable: 'MERGEABLE',
    mergeState: 'BLOCKED',
    ready: false,
  };
  expect(BabysitOwner.onlyOwnerLeft(status, false)).toBe(true);
  expect(
    BabysitOwner.onlyOwnerLeft({ ...status, counts: { pass: 5, fail: 0, pending: 1 } }, false),
  ).toBe(false);
  expect(BabysitOwner.onlyOwnerLeft(status, true)).toBe(false);
  // An open thread or a stuck round is work left, so the session does not ask yet.
  expect(BabysitOwner.onlyOwnerLeft(status, false, true)).toBe(false);
  expect(BabysitOwner.onlyOwnerLeft({ ...status, mergeState: 'CLEAN', ready: true }, false)).toBe(
    false,
  );
  // A decision left for the owner reaches them on a PR with no required approval.
  expect(
    BabysitOwner.onlyOwnerLeft({ ...status, mergeState: 'CLEAN', ready: true }, false, false, true),
  ).toBe(true);
});

test('only a fix closes a blocking finding; any other answer leaves it for the owner', () => {
  const answer: Answer = {
    kind: 'thread',
    ref: 'T1',
    decision: 'no-change',
    reason: 'wrong',
    reply: 'No.',
  };
  expect(BabysitAnswer.blockingGuard(answer, 'blocking: docs did not move')?.decision).toBe(
    'owner',
  );
  expect(BabysitAnswer.blockingGuard(answer, '**blocking** (review.md)')?.decision).toBe('owner');
  expect(
    BabysitAnswer.blockingGuard({ ...answer, decision: 'must-fix' }, 'blocking: x')?.decision,
  ).toBe('must-fix');
  expect(BabysitAnswer.blockingGuard(answer, 'note: rename')?.decision).toBe('no-change');
  expect(BabysitAnswer.blockingGuard(undefined, 'blocking: x')).toBeUndefined();
});

const item = (fields: Partial<Item>): Item => ({
  kind: 'thread',
  ref: 'T1',
  url: 'u',
  author: 'bot',
  decision: 'owner',
  reason: 'a policy call',
  action: 'left for the owner',
  resolved: false,
  ...fields,
});

test('a failed check or an unfixed blocking finding left for the owner needs them now', () => {
  const check = item({ kind: 'check', ref: 'deploy', reason: 'a missing secret' });
  const blocking = item({ ref: 'T2', reason: 'a blocking finding closes only with a fix; no' });
  expect(
    BabysitOwner.decisionsNow([
      item({}),
      check,
      blocking,
      item({ decision: 'no-change', kind: 'check' }),
    ]),
  ).toEqual([check, blocking]);
});

test('an unanswered item does not stop the owner', () => {
  expect(
    BabysitOwner.decisionsNow([item({ kind: 'check', reason: 'the agent gave no decision' })]),
  ).toEqual([]);
});

test('the ask names what the owner must do', () => {
  const base = { repo: 'a/b', number: '7', stuck: false, left: false, now: [] };
  expect(BabysitOwner.ownerAsk(base)).toBeNull();
  expect(BabysitOwner.ownerAsk({ ...base, stuck: true })).toContain('fixed form');
  expect(BabysitOwner.ownerAsk({ ...base, left: true })).toContain(
    'https://github.com/a/b/pull/7. Once they agree, run `bun run pr merge 7 --owner`.',
  );
  expect(BabysitOwner.ownerAsk({ ...base, now: [{ ref: 'deploy' }] })).toContain(
    'deploy need the owner now',
  );
});

test('a comment with no answer gets no reply, and does not go to the owner', async () => {
  const gh = FakeRun.fake([]);
  const items = await BabysitAnswer.answerComments({
    run: gh.run,
    repo: 'a/b',
    answers: [],
    pushed: null,
    plan: {
      number: 7,
      head: 'h3adbeef',
      approved: false,
      triggers: [],
      sync: 'none',
      failed: [],
      threads: [],
      comments: [{ id: 3, author: 'bot', body: 'A thought.', at: '', url: '' }],
      ownerNow: [],
      skip: null,
      stuck: false,
    },
  });
  expect(items).toEqual([]);
  expect(gh.calls).toEqual([]);
});
