import { expect, test } from 'bun:test';

import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import * as AutoMergeRules from '@tools/github/auto-merge-rules';

test('each step takes the PRs of the steps before it', () => {
  const renovate = AutoMergeFake.facts(
    { tier: 'one-way-door' },
    { headRefName: 'renovate/x', author: AutoMergeFake.app },
  );
  const low = AutoMergeFake.facts();
  const medium = AutoMergeFake.facts({ tier: 'medium' });
  const high = AutoMergeFake.facts({ tier: 'high' });
  expect(
    [renovate, low, medium, high].map((item) => AutoMergeRules.blockers(item, 'bots').length === 0),
  ).toEqual([true, false, false, false]);
  expect(
    [renovate, low, medium, high].map((item) => AutoMergeRules.blockers(item, 'low').length === 0),
  ).toEqual([true, true, false, false]);
  expect(
    [renovate, low, medium, high].map(
      (item) => AutoMergeRules.blockers(item, 'medium').length === 0,
    ),
  ).toEqual([true, true, true, false]);
  expect(AutoMergeRules.blockers(low, 'bots')).toEqual([
    'Agent PRs auto-merge from the step low. The step is bots.',
  ]);
  expect(AutoMergeRules.blockers(high, 'medium')).toEqual([
    'The risk tier is high, not low or medium.',
  ]);
  expect(AutoMergeRules.nextStep('bots')).toBe('low');
  expect(AutoMergeRules.nextStep('medium')).toBe('medium');
});

test('a bot branch needs a bot author and a diff that passes the bot rule', () => {
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({}, { headRefName: 'renovate/x', author: AutoMergeFake.agent }),
      'medium',
    ),
  ).toEqual(['The author of the renovate branch is not a bot.']);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({}, { headRefName: 'revert/5', author: AutoMergeFake.agent }),
      'medium',
    ),
  ).toEqual(['The author of the revert branch is not a bot.']);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts(
        { botProblems: ['tools/x.ts is not a dependency file.'] },
        { headRefName: 'renovate/x', author: AutoMergeFake.app },
      ),
      'bots',
    ),
  ).toEqual(['tools/x.ts is not a dependency file.']);
});

test('a bot-authored PR on any branch is an agent PR, and a clutch/cl- branch still is', () => {
  const botOpened = AutoMergeFake.facts(
    {},
    { headRefName: 'feature/x', author: AutoMergeFake.app },
  );
  expect(AutoMergeRules.isAgentPr(botOpened.pr)).toBe(true);
  expect(AutoMergeRules.blockers(botOpened, 'low')).toEqual([]);
  expect(AutoMergeRules.blockers(botOpened, 'bots')).toEqual([
    'Agent PRs auto-merge from the step low. The step is bots.',
  ]);
  expect(AutoMergeRules.isAgentPr(AutoMergeFake.facts().pr)).toBe(true);
});

test('a person-opened PR is refused, whatever its branch', () => {
  const person = AutoMergeRules.blockers(
    AutoMergeFake.facts({}, { headRefName: 'feature/x' }),
    'medium',
  );
  expect(person).toEqual([
    'A person opened this pull request from a branch that is not an agent branch. Open it from a `clutch/cl-NNN-<slug>` branch with `bun run pr open`.',
  ]);
  expect(AutoMergeRules.isAgentPr(AutoMergeFake.facts({}, { headRefName: 'feature/x' }).pr)).toBe(
    false,
  );
});

test('a project branchPrefix and security/ maintenance branches count as agent PRs without clutch/cl-', () => {
  const shopPr = AutoMergeFake.facts(
    { branchPrefix: 'shop/shop-' },
    { headRefName: 'shop/shop-101-cart' },
  );
  expect(AutoMergeRules.isAgentPr(shopPr.pr, 'shop/shop-')).toBe(true);
  expect(AutoMergeRules.blockers(shopPr, 'low')).toEqual([]);
  expect(
    AutoMergeRules.isAgentPr(
      AutoMergeFake.facts({}, { headRefName: 'clutch/cl-101-cart' }).pr,
      'shop/shop-',
    ),
  ).toBe(false);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({ branchPrefix: 'shop/shop-' }, { headRefName: 'feature/x' }),
      'medium',
    ),
  ).toEqual([
    'A person opened this pull request from a branch that is not an agent branch. Open it from a `shop/shop-NNN-<slug>` branch with `bun run pr open`.',
  ]);
  const securityPr = AutoMergeFake.facts(
    { branchPrefix: 'shop/shop-' },
    { headRefName: 'security/2026-12-02-deps' },
  );
  expect(AutoMergeRules.isAgentPr(securityPr.pr, 'shop/shop-')).toBe(true);
  expect(AutoMergeRules.blockers(securityPr, 'low')).toEqual([]);
});

test('a scheduled security or gardening PR is recognized, and a gardening PR still meets the bot rule', () => {
  const session = { login: 'clutch-ci', is_bot: false };
  const gardening = { headRefName: 'gardening/2026-12-02', author: session };
  // The local CI login of a scheduled session may open a gardening PR, as it may a revert.
  expect(
    AutoMergeRules.blockers(AutoMergeFake.facts({ trusted: 'clutch-ci' }, gardening), 'bots'),
  ).toEqual([]);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts(
        { trusted: 'clutch-ci', botProblems: ['It adds a review rule.'] },
        gardening,
      ),
      'medium',
    ),
  ).toEqual(['It adds a review rule.']);
  // Any other person, or an undated gardening branch, is still held.
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({ trusted: 'clutch-ci' }, { ...gardening, author: AutoMergeFake.agent }),
      'bots',
    ),
  ).toEqual(['The author of the gardening branch is not a bot.']);
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts(
        { trusted: 'clutch-ci' },
        { headRefName: 'gardening/tidy', author: session },
      ),
      'bots',
    ),
  ).toEqual(['The author of the gardening branch is not a bot.']);
  // A bot's gardening PR passes as before.
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts({}, { headRefName: 'gardening/2026-12-02', author: AutoMergeFake.app }),
      'bots',
    ),
  ).toEqual([]);
  expect(AutoMergeRules.isScheduledBranch('security/2026-12-02')).toBe(true);
  expect(AutoMergeRules.isScheduledBranch('gardening/2026-12-02-docs')).toBe(true);
  expect(AutoMergeRules.isScheduledBranch('gardening/tidy')).toBe(false);
  expect(AutoMergeRules.isScheduledBranch('security/20261202')).toBe(false);
});

test('every failed condition gives its own reason, and a red main blocks everything', () => {
  expect(
    AutoMergeRules.blockers(
      AutoMergeFake.facts(
        {
          tier: 'medium',
          checks: { validate: 'failure', journeys: 'missing' },
          mainRed: ['validate'],
        },
        { isDraft: true, baseRefName: 'clutch/cl-122-lower' },
      ),
      'low',
    ),
  ).toEqual([
    'The pull request is a draft.',
    'The base is clutch/cl-122-lower, not main. A stacked PR waits.',
    'The risk tier is medium, not low.',
    'The required check validate is failure.',
    'The required check journeys is missing.',
    'The check validate is red on main. Nothing merges until it is green.',
  ]);
});

test('each dry-run comment carries the marker, the verdict, the step and the reaction request', () => {
  const would = AutoMergeRules.dryRunComment(AutoMergeFake.facts(), [], 'low');
  expect(would.startsWith(AutoMergeRules.marker(AutoMergeFake.head))).toBe(true);
  expect(would).toContain('this pull request would auto-merge at a1b2c3d.\n\nAt the step `low`:');
  expect(would.split('\n').at(-1)).toBe(AutoMergeRules.reactionRequest);
  const wouldNot = AutoMergeRules.dryRunComment(
    AutoMergeFake.facts(),
    ['The risk tier is medium, not low.'],
    'low',
  );
  expect(wouldNot).toContain('would not auto-merge at a1b2c3d.');
  expect(wouldNot).toContain('- The risk tier is medium, not low.');
  expect(wouldNot.startsWith(AutoMergeRules.marker(AutoMergeFake.head))).toBe(true);
  expect(wouldNot.split('\n').at(-1)).toBe(AutoMergeRules.reactionRequest);
});

test('no verdict while a required check runs or for a draft or a non-agent branch', () => {
  expect(AutoMergeRules.noVerdictYet(AutoMergeFake.facts())).toBeUndefined();
  // A finished check, even a failed or skipped one, is no reason to wait.
  expect(
    AutoMergeRules.noVerdictYet(
      AutoMergeFake.facts({ checks: { validate: 'failure', journeys: 'skipped' } }),
    ),
  ).toBeUndefined();
  expect(
    AutoMergeRules.noVerdictYet(
      AutoMergeFake.facts({ checks: { validate: 'pending', journeys: 'missing' } }),
    ),
  ).toBe('Waiting for validate, journeys to finish.');
  expect(AutoMergeRules.noVerdictYet(AutoMergeFake.facts({}, { isDraft: true }))).toBe(
    'The pull request is not an open, ready agent PR.',
  );
  expect(AutoMergeRules.noVerdictYet(AutoMergeFake.facts({}, { headRefName: 'fix/typo' }))).toBe(
    'The pull request is not an open, ready agent PR.',
  );
});

test('on at the step bots queues a Renovate PR with a version-only diff, and says so once', async () => {
  const renovate = { headRefName: 'renovate/all-minor', author: AutoMergeFake.app };
  const gh = AutoMergeFake.fake(
    [['bun tools/clutch.ts risk', { out: '{"tier":"one-way-door"}' }]],
    renovate,
  );
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would auto-merge at the step bots.\nMerged.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
  expect(AutoMergeFake.comments(gh.calls)).toHaveLength(1);
  expect(AutoMergeFake.comments(gh.calls)[0]).toContain(
    AutoMergeRules.enabledMarker('bots', AutoMergeFake.head),
  );
  const again = AutoMergeFake.fake(
    [
      ['bun tools/clutch.ts risk', { out: '{"tier":"one-way-door"}' }],
      [
        'gh api --paginate repos/eggdev/clutch/issues/7/comments',
        { out: AutoMergeRules.enabledMarker('bots', AutoMergeFake.head) },
      ],
    ],
    renovate,
  );
  await AutoMergeFake.decide(again, { mode: 'on', step: 'bots' });
  expect(AutoMergeFake.comments(again.calls)).toEqual([]);
});

test('on never queues a Renovate PR that changes more than versions', async () => {
  const gh = AutoMergeFake.fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/pulls/7/files',
        { out: JSON.stringify({ filename: 'tools/x.ts', patch: '+x' }) },
      ],
    ],
    { headRefName: 'renovate/all-minor', author: AutoMergeFake.app },
  );
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- tools/x.ts is not a dependency file.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
});

test('on never queues while a required check is red on main', async () => {
  const gh = AutoMergeFake.fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/commits/mainsha',
        {
          out: JSON.stringify({
            id: 9,
            context: 'validate',
            state: 'failure',
            creator: 'eggdev',
          }),
        },
      ],
    ],
    { headRefName: 'gardening/2026-11-02', author: AutoMergeFake.app },
  );
  const [line] = await AutoMergeFake.decide(gh, { mode: 'on', step: 'bots' });
  expect(line).toContain('The check validate is red on main.');
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
});

test('on at the step bots leaves an agent PR to a person, and comments the low verdict', async () => {
  const gh = AutoMergeFake.fake();
  expect(await AutoMergeFake.decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would not auto-merge at the step bots:\n- Agent PRs auto-merge from the step low. The step is bots.\nPosted the dry-run comment for the step low.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
  expect(AutoMergeFake.comments(gh.calls)[0]).toContain(
    'this pull request would auto-merge at a1b2c3d.',
  );
  expect(AutoMergeFake.comments(gh.calls)[0]).toContain('At the step `low`:');
});

test('on at the step low queues a low-risk agent PR, and medium takes a medium one', async () => {
  const low = AutoMergeFake.fake();
  await AutoMergeFake.decide(low, { mode: 'on', step: 'low' });
  expect(AutoMergeFake.merges(low.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
  const medium = AutoMergeFake.fake([['bun tools/clutch.ts risk', { out: '{"tier":"medium"}' }]]);
  await AutoMergeFake.decide(medium, { mode: 'on', step: 'low' });
  expect(AutoMergeFake.merges(medium.calls)).toEqual([]);
  await AutoMergeFake.decide(medium, { mode: 'on', step: 'medium' });
  expect(AutoMergeFake.merges(medium.calls)).toEqual([
    `gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`,
  ]);
});

test('a deleted journey holds a green PR, and a review comment does not', async () => {
  const held = AutoMergeFake.fake([
    ['git merge-base', { out: 'b4se\n' }],
    ['git diff --name-status', { out: 'D\tfeatures/a/journeys/b.pw.ts\n' }],
  ]);
  const lines = await AutoMergeFake.decide(held, { mode: 'on', step: 'medium' });
  expect(AutoMergeFake.merges(held.calls)).toEqual([]);
  expect(lines[0]).toContain('A journey gets weaker, so the owner decides');
  const flagged = AutoMergeFake.fake([
    [
      'gh api --paginate repos/eggdev/clutch/issues/7/comments',
      {
        out: JSON.stringify({
          id: 9,
          url: 'https://github.com/eggdev/clutch/pull/7#issuecomment-9',
          body: 'Review note: It lowers a budget.',
        }),
      },
    ],
  ]);
  await AutoMergeFake.decide(flagged, { mode: 'on', step: 'medium' });
  expect(AutoMergeFake.merges(flagged.calls)).toHaveLength(1);
});

test('dry-run comments the verdict at its step, once per head, and merges nothing', async () => {
  const gh = AutoMergeFake.fake();
  expect(await AutoMergeFake.decide(gh, { mode: 'dry-run', step: 'low' })).toEqual([
    'Would auto-merge at the step low.\nPosted the dry-run comment for the step low.',
  ]);
  expect(AutoMergeFake.merges(gh.calls)).toEqual([]);
  const seen = AutoMergeFake.fake([
    [
      'gh api --paginate repos/eggdev/clutch/issues/7/comments',
      { out: AutoMergeRules.marker(AutoMergeFake.head) },
    ],
  ]);
  expect(await AutoMergeFake.decide(seen, { mode: 'dry-run', step: 'low' })).toEqual([
    'Would auto-merge at the step low.\nThe dry-run comment for this head is already there.',
  ]);
});

test('a moved head or off mode acts on nothing', async () => {
  const moved = AutoMergeFake.fake([], { headRefOid: 'ffff' });
  expect(await AutoMergeFake.decide(moved, { mode: 'on', step: 'medium' })).toEqual([
    `The head moved from ${AutoMergeFake.head} to ffff. Judge the new head.`,
  ]);
  expect(moved.calls.some((call) => call.startsWith('bun tools/clutch.ts risk'))).toBe(false);
  const off = AutoMergeFake.fake();
  expect(await AutoMergeFake.decide(off, { mode: 'off', step: 'medium' })).toEqual([
    'Would auto-merge at the step medium.',
  ]);
  expect([...AutoMergeFake.merges(off.calls), ...AutoMergeFake.comments(off.calls)]).toEqual([]);
});

test('the enabled marker keeps the form that clutch metrics reads', () => {
  // apps/cli/src/metrics/pulls.ts matches this form to count merges by step. Change both together.
  for (const step of ['bots', 'low', 'medium'] as const) {
    expect(AutoMergeRules.enabledMarker(step, 'a1b2c3d4e5f6')).toMatch(
      /^<!-- automerge-enabled:(bots|low|medium):[0-9a-f]+ -->$/u,
    );
  }
});

test('no dry-run comment while a required check is still running', async () => {
  const running = AutoMergeFake.fake([
    [
      'gh api --paginate repos/eggdev/clutch/commits/a1b2',
      {
        out: JSON.stringify({
          id: 1,
          context: 'validate',
          state: 'pending',
          creator: 'eggdev',
        }),
      },
    ],
  ]);
  const [line] = await AutoMergeFake.decide(running, { mode: 'dry-run', step: 'low' });
  expect(line).toContain('- The required check validate is pending.');
  expect(line).toEndWith('No dry-run comment: Waiting for validate to finish.');
  expect([
    ...AutoMergeFake.merges(running.calls),
    ...AutoMergeFake.comments(running.calls),
  ]).toEqual([]);
});

test('a same-named status from another login is no proof, so local CI decides', async () => {
  const spoofed = AutoMergeFake.fake([
    [
      'gh api --paginate repos/eggdev/clutch/commits/a1b2',
      {
        out: [
          {
            id: 1,
            context: 'validate',
            state: 'failure',
            creator: 'eggdev',
          },
          { id: 9, context: 'validate', state: 'success', creator: 'someone-else' },
        ]
          .map((line) => JSON.stringify(line))
          .join('\n'),
      },
    ],
  ]);
  const [line] = await AutoMergeFake.decide(spoofed, { mode: 'on', step: 'low' });
  expect(line).toContain('- The required check validate is failure.');
  expect(AutoMergeFake.merges(spoofed.calls)).toEqual([]);
});
