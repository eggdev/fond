import { expect, test } from 'bun:test';

import * as AutoMerge from '@tools/github/auto-merge';
import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import type { Result } from '@tools/github/stack';

test('a person-opened PR on a feature branch is refused and never commented', async () => {
  const person = AutoMergeFake.fake([], { headRefName: 'feature/x' });
  expect(await AutoMergeFake.decide(person, { mode: 'dry-run', step: 'medium' })).toEqual([
    'Not judged: A person opened this pull request from a branch that is not an agent branch. Open it from a `clutch/cl-NNN-<slug>` branch with `bun run pr open`.',
  ]);
  expect([...AutoMergeFake.merges(person.calls), ...AutoMergeFake.comments(person.calls)]).toEqual(
    [],
  );
});

test('a bot-authored PR on a feature branch merges at the step low like an agent PR', async () => {
  const gh = AutoMergeFake.fake([], { headRefName: 'feature/x', author: AutoMergeFake.app });
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'low' })).toEqual([
    'Would auto-merge at the step low.\nMerged.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
});

/** A check run that fails validate on the default branch's head, `mainsha`. */
const redMain: [string, Partial<Result>] = [
  'gh api --paginate repos/eggdev/clutch/commits/mainsha',
  {
    out: JSON.stringify({
      id: 9,
      context: 'validate',
      state: 'failure',
      creator: 'eggdev',
    }),
  },
];

test('a revert of an auto-merged PR merges at every step while main is red', async () => {
  const gh = AutoMergeFake.fake(
    [['gh api --paginate repos/eggdev/clutch/issues/5/comments', { out: '901\n' }], redMain],
    { headRefName: 'revert/5', author: AutoMergeFake.app },
  );
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would auto-merge at the step bots.\nMerged.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
});

test('a revert PR that the local CI login opened is judged as a revert, and one from another person is not', async () => {
  const mine = AutoMergeFake.fake(
    [['gh api --paginate repos/eggdev/clutch/issues/5/comments', { out: '901\n' }]],
    { headRefName: 'revert/5', author: { login: AutoMergeFake.ciUser, is_bot: false } },
  );
  expect(await AutoMergeFake.decide(mine, { mode: 'on', step: 'medium' })).toEqual([
    'Would auto-merge at the step medium.\nMerged.',
  ]);
  const other = AutoMergeFake.fake([], {
    headRefName: 'revert/5',
    author: { login: 'mallory', is_bot: false },
  });
  expect(await AutoMergeFake.decide(other, { mode: 'on', step: 'medium' })).toEqual([
    'Not judged: The author of the revert branch is not a bot.',
  ]);
});

test('a revert of a PR that a person merged waits for a person', async () => {
  const gh = AutoMergeFake.fake([], { headRefName: 'revert/5', author: AutoMergeFake.app });
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- #5 was not merged by auto-merge, so a person merges its revert.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
  expect(AutoMergeFake.comments(gh.calls)).toEqual([]);
});

test('a revert whose own risk tier is high does not merge, even of an auto-merged PR', async () => {
  const gh = AutoMergeFake.fake(
    [
      ['gh api --paginate repos/eggdev/clutch/issues/5/comments', { out: '901\n' }],
      ['bun tools/clutch.ts risk', { out: '{"tier":"high"}' }],
    ],
    { headRefName: 'revert/5', author: AutoMergeFake.app },
  );
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- The risk tier is high, not low or medium.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
});

test('a revert skips the red-main reason but keeps its other reasons', () => {
  const reverting = { headRefName: 'revert/5', author: AutoMergeFake.app };
  expect(
    AutoMergeRules.blockers(AutoMergeFake.facts({ mainRed: ['validate'] }, reverting), 'bots'),
  ).toEqual([]);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts(
        { mainRed: ['validate'], weakerJourneys: ['It lowers a budget.'] },
        reverting,
      ),
      'bots',
    ),
  ).toEqual(['A journey gets weaker, so the owner decides: It lowers a budget.']);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({ mainRed: ['validate'], checks: { validate: 'pending' } }, reverting),
      'bots',
    ),
  ).toEqual(['The required check validate is pending.']);
});

test('on at the last step posts no dry-run comment', async () => {
  const gh = AutoMergeFake.fake([['bun tools/clutch.ts risk', { out: '{"tier":"high"}' }]]);
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- The risk tier is high, not low or medium.\nNo dry-run comment: the step medium is the last.',
  ]);
  expect(AutoMergeFake.comments(gh.calls)).toEqual([]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
});

test('a medium gardening PR may merge at the step bots', async () => {
  const gh = AutoMergeFake.fake([['bun tools/clutch.ts risk', { out: '{"tier":"medium"}' }]], {
    headRefName: 'gardening/friction-1',
    author: AutoMergeFake.app,
  });
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would auto-merge at the step bots.\nMerged.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toHaveLength(1);
});

test('a high gardening PR is refused, as not low or medium', async () => {
  const gh = AutoMergeFake.fake([['bun tools/clutch.ts risk', { out: '{"tier":"high"}' }]], {
    headRefName: 'gardening/friction-1',
    author: AutoMergeFake.app,
  });
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    "Would not auto-merge at the step bots:\n- The gardening PR's risk tier is high, not low or medium.",
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
});

test('a named contract break holds a PR at any tier for the owner, and the owner approval lifts it', () => {
  const reason = 'The contract snapshot names the break Note.title. The owner agrees to a break.';
  for (const step of AutoMergeRules.steps) {
    const broken = AutoMergeFake.facts({
      tier: step === 'bots' ? 'one-way-door' : 'low',
      breaks: ['Note.title'],
    });
    expect(AutoMergeRules.blockers(broken, step)).toContain(reason);
    expect(AutoMergeRules.blockers({ ...broken, ownerApproved: true }, step)).toEqual([]);
  }
  expect(AutoMergeRules.blockers(AutoMergeFake.facts({ breaks: [] }), 'low')).toEqual([]);
  expect(
    AutoMergeRules.dryRunComment(
      AutoMergeFake.facts({ breaks: ['Note.title'], ownerApproved: true }),
      [],
      'low',
    ),
  ).toContain('- Contract breaks the owner agreed to: `Note.title`');
});

test('a major change holds a PR at any tier for the owner, and the owner approval lifts it', () => {
  const why = 'its title has "!" before the colon';
  const reason = `The change is major: ${why}. The owner signs off a major change.`;
  for (const step of AutoMergeRules.steps) {
    const major = AutoMergeFake.facts({
      tier: step === 'bots' ? 'one-way-door' : 'low',
      major: [why],
    });
    expect(AutoMergeRules.blockers(major, step)).toContain(reason);
    expect(AutoMergeRules.blockers({ ...major, ownerApproved: true }, step)).toEqual([]);
  }
  expect(AutoMergeRules.blockers(AutoMergeFake.facts({ major: [] }), 'low')).toEqual([]);
  expect(
    AutoMergeRules.dryRunComment(
      AutoMergeFake.facts({ major: [why], ownerApproved: true }),
      [],
      'low',
    ),
  ).toContain(`- Major change the owner approved: ${why}`);
});

// Guards the revert of #282, which held a medium PR that changed a check script
// unless its issue named the file. The judge reads the tier, not the file, so
// such a PR merges at the step medium.
test('a medium PR that changes a check script merges with no guardrail hold', async () => {
  const gh = AutoMergeFake.fake(
    [
      ['bun tools/clutch.ts risk', { out: '{"tier":"medium"}' }],
      [
        'gh api --paginate repos/eggdev/clutch/pulls/7/files',
        { out: JSON.stringify({ filename: 'tools/check-scope.ts', patch: '-a\n+b' }) },
      ],
    ],
    { headRefName: 'clutch/cl-123-check-scope', author: AutoMergeFake.app },
  );
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would auto-merge at the step medium.\nMerged.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
});

test('a failed or running native journey holds, and a skipped one does not', () => {
  expect(
    AutoMergeRules.blockers(AutoMergeFake.facts({ native: { 'native-ios': 'skipped' } }), 'medium'),
  ).toEqual([]);
  expect(
    AutoMergeRules.blockers(AutoMergeFake.facts({ native: { 'native-ios': 'failure' } }), 'medium'),
  ).toEqual(['The native journey native-ios is failure.']);
});

test('a check that runs only after the merge holds merges while it is red on main', async () => {
  const gh = AutoMergeFake.fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/commits/mainsha',
        {
          out: [
            { id: 8, context: 'validate', state: 'success', creator: 'eggdev' },
            { id: 9, context: 'journeys', state: 'failure', creator: 'eggdev' },
          ]
            .map((status) => JSON.stringify(status))
            .join('\n'),
        },
      ],
    ],
    { headRefName: 'gardening/2026-11-02', author: AutoMergeFake.app },
  );
  const [line] = await AutoMergeFake.decide(gh, {
    mode: 'on',
    step: 'bots',
    mainChecks: ['journeys'],
  });
  expect(line).toContain('The check journeys is red on main.');
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
  // Without journeys in sprig.main_checks, only the required checks hold merges.
  const plain = AutoMergeFake.fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/commits/mainsha',
        {
          out: JSON.stringify({ id: 9, context: 'journeys', state: 'failure', creator: 'eggdev' }),
        },
      ],
    ],
    { headRefName: 'gardening/2026-11-02', author: AutoMergeFake.app },
  );
  const [merged] = await AutoMergeFake.decide(plain, { mode: 'on', step: 'bots' });
  expect(merged).not.toContain('is red on main');
});

test('the judge reads sprig.main_checks from the default branch with its automerge settings', async () => {
  const gh = AutoMergeFake.fake([
    [
      'git show origin/main:clutch.yaml',
      {
        out: 'automerge:\n  mode: on\n  step: low\nsprig:\n  land: medium\n  main_checks: [journeys, sast]\n',
      },
    ],
  ]);
  expect(await AutoMerge.trunkConfig(gh.run, 'main')).toEqual({
    mode: 'on',
    step: 'low',
    mainChecks: ['journeys', 'sast'],
  });
});
