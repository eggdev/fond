import { expect, test } from 'bun:test';

import * as AutoMerge from '@tools/github/auto-merge';
import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import type { Result } from '@tools/github/stack';

const reviews = 'gh api --paginate repos/eggdev/clutch/pulls/7/reviews';
const oneWayDoor: [string, { out: string }] = [
  'bun tools/clutch.ts risk',
  { out: '{"tier":"one-way-door"}' },
];

test("the owner's approval of the head lifts the tier and the owner findings, and nothing else", () => {
  const held = AutoMergeFake.facts({
    tier: 'one-way-door',
    weakerJourneys: ['x.pw.ts: it no longer proves the outcome `paid`.'],
  });
  expect(AutoMergeRules.blockers(held, 'medium')).toEqual([
    'The risk tier is one-way-door, not low or medium.',
    'A journey gets weaker, so the owner decides: x.pw.ts: it no longer proves the outcome `paid`.',
  ]);
  expect(AutoMergeRules.blockers({ ...held, ownerApproved: true }, 'bots')).toEqual([]);
  expect(
    AutoMergeRules.blockers(
      {
        ...held,
        ownerApproved: true,
        checks: { validate: 'pending' },
        mainRed: ['validate'],
      },
      'medium',
    ),
  ).toEqual([
    'The required check validate is pending.',
    'The check validate is red on main. Nothing merges until it is green.',
  ]);
  expect(AutoMergeRules.blockers({ ...held, ownerApproved: true }, 'medium')).toEqual([]);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({ ownerApproved: true }, { isDraft: true }),
      'medium',
    ),
  ).toEqual(['The pull request is a draft.']);
  expect(AutoMergeRules.verdictText([], 'medium', true)).toBe(
    'Would auto-merge at the step medium. The owner approved this head.',
  );
});

/** Whether the owner `eggdev` approved the head, when the reviews API answers `out`. */
const approved = (out: string) =>
  AutoMerge.ownerApproved(
    AutoMergeFake.fake([[reviews, { out }]]).run,
    'eggdev/clutch',
    '7',
    AutoMergeFake.head,
    'eggdev',
  );

test("only the owner's latest approving or change-asking review on the head counts", async () => {
  expect(await approved(`APPROVED\t${AutoMergeFake.head}`)).toBe(true);
  expect(await approved('APPROVED\toldsha')).toBe(false);
  expect(
    await approved(`APPROVED\t${AutoMergeFake.head}\nCHANGES_REQUESTED\t${AutoMergeFake.head}`),
  ).toBe(false);
  expect(
    await approved(`CHANGES_REQUESTED\t${AutoMergeFake.head}\nAPPROVED\t${AutoMergeFake.head}`),
  ).toBe(true);
  expect(await approved('')).toBe(false);
  const noOwner = AutoMergeFake.fake([[reviews, { out: `APPROVED\t${AutoMergeFake.head}` }]]);
  expect(await AutoMerge.ownerApproved(noOwner.run, 'eggdev/clutch', '7', AutoMergeFake.head)).toBe(
    false,
  );
  expect(noOwner.calls.filter((call) => call.startsWith(reviews))).toEqual([]);
});

test('on queues a one-way-door PR once the owner approved its head, and not before', async () => {
  const waiting = AutoMergeFake.fake([oneWayDoor]);
  const [before] = await AutoMergeFake.decide(waiting, {
    mode: 'on',
    step: 'medium',
    owner: 'eggdev',
  });
  expect(before).toContain('The risk tier is one-way-door, not low or medium.');
  expect(AutoMergeFake.merges(waiting.calls)).toEqual([]);
  const afterApproval = AutoMergeFake.fake([
    oneWayDoor,
    [reviews, { out: `APPROVED\t${AutoMergeFake.head}` }],
  ]);
  expect(
    await AutoMergeFake.decide(afterApproval, { mode: 'on', step: 'medium', owner: 'eggdev' }),
  ).toEqual(['Would auto-merge at the step medium. The owner approved this head.\nMerged.']);
  expect(AutoMergeFake.merges(afterApproval.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
  expect(afterApproval.calls.find((call) => call.startsWith(reviews))).toContain(
    'select(.user.login == "eggdev"',
  );
});

test("the owner's approval never lifts the bot rule", () => {
  const renovate = AutoMergeFake.facts(
    { ownerApproved: true, botProblems: ['tools/x.ts is not a dependency file.'] },
    { headRefName: 'renovate/all-minor', author: { login: 'app/renovate', is_bot: true } },
  );
  expect(AutoMergeRules.blockers(renovate, 'medium')).toEqual([
    'tools/x.ts is not a dependency file.',
  ]);
});

const contract = 'gh api repos/eggdev/clutch/contents/contract.json';

/** The files of pull request 7, as `gh api repos/<repo>/pulls/7/files` lists them. */
const files = (...names: string[]): [string, Partial<Result>] => [
  'gh api --paginate repos/eggdev/clutch/pulls/7/files',
  { out: names.map((filename) => JSON.stringify({ filename, patch: '' })).join('\n') },
];

/** A snapshot of the head that names `breaks`. */
const snapshot = (breaks: unknown): [string, Partial<Result>] => [
  contract,
  { out: JSON.stringify({ breaks }) },
];

test('on holds a low-risk PR whose diff makes a contract break, until the owner approves its head', async () => {
  const config = { mode: 'on', step: 'medium', owner: 'eggdev' } as const;
  const waiting = AutoMergeFake.fake([files('contract.json'), snapshot(['Note.title'])]);
  const [before] = await AutoMergeFake.decide(waiting, config);
  expect(before).toContain(
    'The contract snapshot names the break Note.title. The owner agrees to a break.',
  );
  expect(AutoMergeFake.merges(waiting.calls)).toEqual([]);
  expect(waiting.calls.filter((call) => call.includes('/pulls/7/files'))).toHaveLength(1);
  const approvedHead = AutoMergeFake.fake([
    files('contract.json'),
    snapshot(['Note.title']),
    [reviews, { out: `APPROVED\t${AutoMergeFake.head}` }],
  ]);
  expect(await AutoMergeFake.decide(approvedHead, config)).toEqual([
    'Would auto-merge at the step medium. The owner approved this head.\nMerged.',
  ]);
  const untouched = AutoMergeFake.fake([files('docs/x.md'), snapshot(['Note.title'])]);
  expect(await AutoMergeFake.decide(untouched, config)).toEqual([
    'Would auto-merge at the step medium.\nMerged.',
  ]);
});

test('on holds a gardening PR that adds a review rule, until the owner approves its head', async () => {
  const config = { mode: 'on', step: 'bots', owner: 'eggdev' } as const;
  const gardening = {
    headRefName: 'gardening/2026-11-16',
    author: { login: 'app/x', is_bot: true },
  };
  const rule: [string, Partial<Result>] = [
    'gh api --paginate repos/eggdev/clutch/pulls/7/files',
    { out: JSON.stringify({ filename: 'docs/contributing/review.md', patch: '+- Trigger: x' }) },
  ];
  const waiting = AutoMergeFake.fake([rule], gardening);
  expect(await AutoMergeFake.decide(waiting, config)).toEqual([
    'Would not auto-merge at the step bots:\n- The gardening pass proposes a rule. The owner approves a new rule. It changes docs/contributing/review.md.',
  ]);
  expect(AutoMergeFake.merges(waiting.calls)).toEqual([]);
  const approvedHead = AutoMergeFake.fake(
    [rule, [reviews, { out: `APPROVED\t${AutoMergeFake.head}` }]],
    gardening,
  );
  expect(await AutoMergeFake.decide(approvedHead, config)).toEqual([
    'Would auto-merge at the step bots. The owner approved this head.\nMerged.',
  ]);
  // GitHub leaves out the patch of a large file, and the listing then says `null`.
  const noPatch = AutoMergeFake.fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/pulls/7/files',
        { out: '{"filename":"docs/contributing/review.md","patch":null,"previous_filename":null}' },
      ],
    ],
    gardening,
  );
  const [held] = await AutoMergeFake.decide(noPatch, config);
  expect(held).toContain('The gardening pass proposes a rule.');
  expect(AutoMergeFake.merges(noPatch.calls)).toEqual([]);
  // A rename of a check script away from its guardrail path is a changed rule too.
  const renamed = AutoMergeFake.fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/pulls/7/files',
        {
          out: '{"filename":"tools/old/scope.ts","patch":null,"previous_filename":"tools/check-scope.ts"}',
        },
      ],
    ],
    gardening,
  );
  const [moved] = await AutoMergeFake.decide(renamed, config);
  expect(moved).toContain('It changes tools/old/scope.ts.');
  expect(AutoMergeFake.merges(renamed.calls)).toEqual([]);
});
