import { expect, test } from 'bun:test';

import * as Babysit from '@tools/github/babysit';
import * as BabysitAnswer from '@tools/github/babysit-answer';
import type { Answer } from '@tools/github/babysit-answer';
import * as BabysitApply from '@tools/github/babysit-apply';
import * as BabysitLog from '@tools/github/babysit-log';
import type { Round } from '@tools/github/babysit-log';
import type { PrState, Thread } from '@tools/github/babysit-read';
import * as FakeRun from '@tools/github/fake-run';

const now = '2026-11-04T12:00:00Z';

const thread = (id: string, last = 'note: rename this'): Thread => ({
  id,
  path: 'tools/x.ts',
  line: 3,
  outdated: false,
  commentId: 11,
  comments: [{ id: 11, author: 'github-actions', body: last, at: now, url: 'https://x/c11' }],
});

const state = (fields: Partial<PrState> = {}): PrState => ({
  number: 7,
  url: 'https://github.com/acme/shop/pull/7',
  draft: false,
  open: true,
  fork: false,
  author: 'app/eggdev-clutch-bot',
  authorIsBot: true,
  head: 'abc1234def',
  headRef: 'clutch/cl-420-babysit',
  base: 'main',
  labels: [],
  mergeable: 'MERGEABLE',
  behindBy: 0,
  failed: [],
  pending: 0,
  threads: [],
  comments: [],
  approved: false,
  log: BabysitLog.emptyLog(),
  logId: null,
  ...fields,
});

const round = (fields: Partial<Round> = {}): Round => ({
  at: now,
  run: 'https://x/run/1',
  event: 'schedule',
  triggers: ['open-thread'],
  head: 'abc1234def',
  sync: 'none',
  items: [],
  pushed: null,
  cost: { usd: 0.01, models: ['claude-haiku-5-5'] },
  outcome: 'done',
  note: '',
  ...fields,
});

test('a clean PR needs no round', () => {
  expect(Babysit.plan(state(), now).skip).toBe('nothing to do');
});

test('each kind of work is a trigger', () => {
  const next = Babysit.plan(
    state({
      mergeable: 'CONFLICTING',
      failed: [{ name: 'validate', url: 'https://x/actions/runs/9/job/1' }],
      threads: [thread('T1')],
      comments: [{ id: 5, author: 'eggdev', body: 'Why this name?', at: now, url: 'https://x/c5' }],
    }),
    now,
  );
  expect(next.skip).toBeNull();
  expect(next.triggers).toEqual(['conflict', 'red-check', 'open-thread', 'new-comment']);
  expect(next.sync).toBe('conflict');
});

test('a branch far behind its base gets a merge sync', () => {
  expect(Babysit.plan(state({ behindBy: Babysit.behindLimit }), now).sync).toBe('merge');
  expect(Babysit.plan(state({ behindBy: Babysit.behindLimit - 1 }), now).skip).toBe(
    'nothing to do',
  );
});

test('a red check waits until no check is pending', () => {
  const failed = [{ name: 'validate', url: '' }];
  expect(Babysit.plan(state({ failed, pending: 1 }), now).skip).toBe('nothing to do');
});

test('a thread where the babysitter spoke last, and machine comments, are not work', () => {
  const next = Babysit.plan(
    state({
      threads: [thread('T1', `owner decides\n\n${Babysit.replyMarker}`)],
      comments: [
        {
          id: 1,
          author: 'github-actions',
          body: '<!-- ci-explain:1 -->\nFailure summary.',
          at: now,
          url: '',
        },
        {
          id: 2,
          author: 'app/eggdev-clutch-bot',
          body: 'x <!-- automerge-dry-run:abc -->',
          at: now,
          url: '',
        },
        { id: 3, author: 'eggdev', body: '## Babysit log\n', at: now, url: '' },
      ],
    }),
    now,
  );
  expect(next.skip).toBe('nothing to do');
});

test('a comment the log answered is not asked again', () => {
  const comments = [{ id: 5, author: 'cursor[bot]', body: 'Possible bug', at: now, url: '' }];
  expect(Babysit.plan(state({ comments }), now).triggers).toEqual(['new-comment']);
  expect(
    Babysit.plan(state({ comments, log: { version: 1, answered: [5], rounds: [] } }), now).skip,
  ).toBe('nothing to do');
});

test('only agent PRs, never a fork, a draft or a PR labelled off', () => {
  const pr = { author: 'eggdev', authorIsBot: false, fork: false };
  expect(Babysit.isAgentPr({ ...pr, headRef: 'feature/x' })).toBe(false);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'clutch/cl-1-x' })).toBe(true);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'shop/shop-101-cart' }, 'shop/shop-')).toBe(true);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'clutch/cl-1-x' }, 'shop/shop-')).toBe(false);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'security/2026-12-02' }, 'shop/shop-')).toBe(true);
  // A scheduled gardening pass's PR is babysat too, whoever opened it. Its merge still meets the bot rule.
  expect(Babysit.isAgentPr({ ...pr, headRef: 'gardening/2026-12-02' }, 'shop/shop-')).toBe(true);
  expect(
    Babysit.isAgentPr({
      author: 'gardener[bot]',
      authorIsBot: true,
      headRef: 'gardening/2026-12-02',
      fork: false,
    }),
  ).toBe(true);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'gardening/tidy' })).toBe(false);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'revert/12' })).toBe(false);
  expect(Babysit.isAgentPr({ ...pr, headRef: 'gardening/2026-12-02', fork: true })).toBe(false);
  expect(
    Babysit.isAgentPr({ author: 'eggdev-clutch-bot', authorIsBot: true, headRef: 'x', fork: true }),
  ).toBe(false);
  // A Renovate PR is a bot PR, which auto-merge judges by the bot rule, not an agent PR.
  expect(
    Babysit.isAgentPr({
      author: 'renovate',
      authorIsBot: true,
      headRef: 'renovate/x',
      fork: false,
    }),
  ).toBe(false);
  const work = { threads: [thread('T1')] };
  expect(Babysit.plan(state({ ...work, draft: true }), now).skip).toBe('closed or draft');
  expect(Babysit.plan(state({ ...work, labels: ['babysit:off'] }), now).skip).toBe(
    'labelled babysit:off',
  );
});

test('the same work on the same head stops after the cap, and is stuck', () => {
  const rounds = Array.from({ length: Babysit.roundsPerTrigger }, () => round());
  const next = Babysit.plan(
    state({ threads: [thread('T1')], log: { version: 1, answered: [], rounds } }),
    now,
  );
  expect(next.stuck).toBe(true);
  expect(next.skip).toContain('already met the same work');
  // A new head is new work.
  expect(
    Babysit.plan(
      state({
        head: 'fff0000',
        threads: [thread('T1')],
        log: { version: 1, answered: [], rounds },
      }),
      now,
    ).skip,
  ).toBeNull();
});

test('the daily cap counts the rounds of the UTC day', () => {
  const rounds = Array.from({ length: Babysit.roundsPerDay }, (_, i) => round({ head: `h${i}` }));
  const log = { version: 1 as const, answered: [], rounds };
  expect(BabysitLog.roundsToday(log, now)).toBe(Babysit.roundsPerDay);
  expect(Babysit.plan(state({ threads: [thread('T1')], log }), now).skip).toBe(
    `${Babysit.roundsPerDay} rounds today already`,
  );
  expect(BabysitLog.roundsToday(log, '2026-11-05T00:01:00Z')).toBe(0);
});

test('a stuck PR waits for a new head or a person', () => {
  const log = {
    version: 1 as const,
    answered: [],
    rounds: [round({ outcome: 'stuck', at: '2026-11-04T11:00:00Z' })],
  };
  const base = { labels: [Babysit.stuckLabel], log, threads: [thread('T1')] };
  expect(Babysit.plan(state(base), now).skip).toBe(`labelled ${Babysit.stuckLabel}`);
  const comments = [{ id: 9, author: 'eggdev', body: 'Try a merge instead.', at: now, url: '' }];
  expect(Babysit.plan(state({ ...base, comments }), now).skip).toBeNull();
});

test('only a pushed fix or a no-change resolves a thread', () => {
  expect(BabysitAnswer.resolves('must-fix', 'abc')).toBe(true);
  expect(BabysitAnswer.resolves('must-fix', null)).toBe(false);
  expect(BabysitAnswer.resolves('no-change', null)).toBe(true);
  expect(BabysitAnswer.resolves('owner', 'abc')).toBe(false);
  expect(BabysitAnswer.actionOf('cheap-fix', 'abcdef123')).toBe('fixed in abcdef1');
});

test('after the approval a cheap fix waits, and a must-fix still pushes', () => {
  const answers: Answer[] = [
    { kind: 'thread', ref: 'T1', decision: 'cheap-fix', reason: '', reply: '' },
    { kind: 'thread', ref: 'T2', decision: 'must-fix', reason: '', reply: '' },
  ];
  expect(BabysitAnswer.afterApproval(answers, true).map((a) => a.decision)).toEqual([
    'after-approval',
    'must-fix',
  ]);
  expect(BabysitAnswer.afterApproval(answers, false)).toEqual(answers);
});

test('an owner item leaves the round waiting for the owner', () => {
  const item = {
    kind: 'thread' as const,
    ref: 'T',
    url: '',
    author: '',
    reason: '',
    action: '',
    resolved: false,
  };
  expect(BabysitApply.outcomeOf([{ ...item, decision: 'owner' }], null, 'none').outcome).toBe(
    'waiting-owner',
  );
  expect(BabysitApply.outcomeOf([{ ...item, decision: 'no-change' }], null, 'none').outcome).toBe(
    'done',
  );
  expect(BabysitApply.outcomeOf([], null, 'conflict-stuck').outcome).toBe('stuck');
  // A fix that did not pass validate pushes nothing, and the round is stuck, not done.
  expect(BabysitApply.outcomeOf([{ ...item, decision: 'must-fix' }], null, 'none').outcome).toBe(
    'stuck',
  );
  expect(BabysitApply.outcomeOf([{ ...item, decision: 'must-fix' }], 'abc', 'none').outcome).toBe(
    'done',
  );
});

test('apply replies in each thread, resolves the answered ones, reruns a flaky check and writes the log', async () => {
  const graph = JSON.stringify({
    data: {
      repository: {
        pullRequest: {
          number: 7,
          url: 'u',
          isDraft: false,
          state: 'OPEN',
          isCrossRepository: false,
          headRefOid: 'abc1234def',
          headRefName: 'clutch/cl-1-x',
          baseRefName: 'main',
          mergeable: 'MERGEABLE',
          author: { login: 'app/bot' },
          labels: { nodes: [] },
          commits: { nodes: [] },
          reviewThreads: { nodes: [] },
          oldest: { nodes: [] },
          comments: { nodes: [] },
          reviews: { nodes: [] },
        },
      },
    },
  });
  const { run, calls } = FakeRun.fake([
    ['gh api graphql -F', { out: graph }],
    ['gh api repos/acme/shop/compare', { out: '0' }],
  ]);
  const next = Babysit.plan(
    state({
      threads: [thread('T1'), thread('T2'), thread('T3')],
      failed: [{ name: 'journeys', url: 'https://github.com/acme/shop/actions/runs/99/job/1' }],
      comments: [
        { id: 5, author: 'eggdev', body: 'Is this needed?', at: now, url: 'https://x/c5' },
      ],
    }),
    now,
  );
  const answers: Answer[] = [
    { kind: 'thread', ref: 'T1', decision: 'must-fix', reason: 'real', reply: 'Renamed.' },
    {
      kind: 'thread',
      ref: 'T2',
      decision: 'no-change',
      reason: 'already checked',
      reply: 'The caller checks it.',
    },
    { kind: 'thread', ref: 'T3', decision: 'owner', reason: 'policy', reply: 'The owner decides.' },
    { kind: 'check', ref: 'journeys', decision: 'flaky', reason: 'timeout', reply: '' },
    {
      kind: 'comment',
      ref: '5',
      decision: 'no-change',
      reason: 'yes',
      reply: 'Yes, the sweep reads it.',
    },
  ];
  const result = await BabysitApply.apply(run, {
    repo: 'acme/shop',
    owner: 'eggdev',
    plan: next,
    answers,
    pushed: 'feed123abc',
    sync: 'none',
    cost: { usd: 0.02, models: ['claude-haiku-5-5'] },
    event: 'issue_comment',
    runUrl: 'https://x/run/2',
    now,
  });
  const resolved = calls
    .filter((c) => c.includes('resolveReviewThread'))
    .map((c) => /threadId: "(\w+)"/u.exec(c)?.[1]);
  expect(resolved).toEqual(['T1', 'T2']);
  expect(calls.filter((c) => c.includes('/replies')).length).toBe(3);
  expect(calls.some((c) => c.startsWith(`${BabysitAnswer.localCi()} rerun acme/shop#7 `))).toBe(
    true,
  );
  expect(
    calls.some((c) => c.startsWith('gh pr comment 7') && c.includes('Babysitter replies')),
  ).toBe(true);
  expect(calls.some((c) => c.startsWith('gh pr comment 7') && c.includes('## Babysit log'))).toBe(
    true,
  );
  expect(result.outcome).toBe('waiting-owner');
  expect(result.items.find((i) => i.ref === 'T1')?.action).toBe('fixed in feed123');
});

test('GitHub approval does not trigger a round; owner decisions use pr merge --owner', () => {
  const left = thread('T9', `The owner decides.\n\n${Babysit.replyMarker}`);
  expect(Babysit.plan(state({ threads: [left] }), now).skip).toBe('nothing to do');
  const next = Babysit.plan(state({ threads: [left], approved: true }), now);
  expect(next.triggers).toEqual([]);
  expect(next.threads).toEqual([]);
});

test("the owner's approval never closes a blocking finding's thread", () => {
  const blocking: Thread = {
    ...thread('T8', `The fix did not pass validate.\n\n${Babysit.replyMarker}`),
    comments: [
      { id: 21, author: 'github-actions', body: 'blocking: docs did not move', at: now, url: '' },
      {
        id: 22,
        author: 'eggdev',
        body: `Left for the owner.\n\n${Babysit.replyMarker}`,
        at: now,
        url: '',
      },
    ],
  };
  const next = Babysit.plan(state({ threads: [blocking], approved: true }), now);
  expect(next.skip).toBe('nothing to do');
});
