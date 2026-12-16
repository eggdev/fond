import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import * as FakeRun from '@tools/github/fake-run';
import * as MergeFake from '@tools/github/merge-fake';
import * as Pr from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

/** An empty local CI state folder, so no test reads this machine's job logs. */
let stateDir = '';
const saved = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  stateDir = await mkdtemp(path.join(tmpdir(), 'local-ci-state-'));
  process.env['XDG_STATE_HOME'] = stateDir;
});
afterEach(async () => {
  if (saved === undefined) {
    delete process.env['XDG_STATE_HOME'];
  } else {
    process.env['XDG_STATE_HOME'] = saved;
  }
  await rm(stateDir, { recursive: true, force: true });
});

test('merge on the owner word pins the judged head, and needs trusted green statuses', async () => {
  const me = await FakeRun.repoOwner();
  const gh = MergeFake.mergingWithFinding([
    { login: me, state: 'APPROVED', commit: MergeFake.headSha },
  ]);
  expect(
    await Pr.runPr(
      ['merge', '17', '--owner'],
      gh.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).toBe(0);
  expect(gh.calls).toContain(`gh pr merge 17 --merge --match-head-commit ${MergeFake.headSha}`);
  const red = MergeFake.mergingWithFinding([], MergeFake.trusted(MergeFake.headSha, 'failure'));
  await expect(
    Pr.runPr(
      ['merge', '17', '--owner'],
      red.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).rejects.toThrow('no passing local CI status for validate (failure)');
  expect(red.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

test('merge refuses a PR that is not ready, with or without --owner', async () => {
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = MergeFake.mergingWithFinding(
      [],
      [MergeFake.openPr('17', MergeFake.headSha, { mergeable: 'CONFLICTING' })],
    );
    await expect(
      Pr.runPr(args, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), FakeRun.fakeShip().after),
    ).rejects.toThrow('#17 is not ready to merge. Read `bun run pr status 17`.');
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge runs only from a clean checkout at the default branch tip', async () => {
  for (const answers of [
    [['git rev-parse HEAD', { out: 'pr-branch-sha\n' }]],
    [['git status --porcelain', { out: ' M tools/github/auto-merge.ts\n' }]],
  ] as [string, Partial<Result>][][]) {
    const gh = MergeFake.mergingWithFinding([], answers);
    await expect(
      Pr.runPr(
        ['merge', '17'],
        gh.run,
        FakeRun.noWrite,
        FakeRun.fakeClock(),
        FakeRun.fakeShip().after,
      ),
    ).rejects.toThrow(
      'run it from a clean checkout at origin/main: git switch --detach origin/main',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
  // Local friction notes are not code, so they do not stop the merge.
  const notes = MergeFake.mergingWithFinding(
    [],
    [['git status --porcelain', { out: ' M .clutch/friction.jsonl\n' }]],
  );
  expect(
    await Pr.runPr(
      ['merge', '17', '--owner'],
      notes.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).toBe(0);
});

/**
 * The checkout at main's tip before the merge, and main's tip after it: the
 * release commit, or a newer merge, sits on top of the merge commit m3rge.
 */
const tipMoves: [string, Partial<Result> | Partial<Result>[]][] = [
  ['git rev-parse HEAD', { out: 'mainbase\n' }],
  ['git rev-parse origin/main', [{ out: 'mainbase\n' }, { out: 't1p\n' }]],
];

/** A green, low-risk agent PR 7, judged in the session, with the default branch's clutch.yaml `config`. */
const inSession = (config: string, answers: [string, Partial<Result> | Partial<Result>[]][] = []) =>
  AutoMergeFake.fake([
    ...answers,
    ['git show origin/main:clutch.yaml', { out: config }],
    ['gh pr view 7 --json mergeCommit', { out: 'm3rge\n' }],
    [
      `gh api --paginate repos/eggdev/clutch/commits/${AutoMergeFake.head}/statuses`,
      { out: MergeFake.statusesOf('success') },
    ],
    FakeRun.commentsOf('7'),
    MergeFake.openPr('7', AutoMergeFake.head, {
      number: 7,
      headRefName: 'clutch/cl-123-docs',
      author: { login: 'eggdev', is_bot: false },
      isDraft: false,
    }),
  ]);

test('merge judges the PR in the session with the default branch settings, merges it, and reports main', async () => {
  const gh = inSession('automerge:\n  mode: on\n  step: medium\n', tipMoves);
  const ship = FakeRun.fakeShip({ outcome: 'released' });
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(['merge', '7'], gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  // The release, then the deploy of main's tip after it, never the older merge commit.
  expect(ship.calls).toEqual(['release', 'deploy t1p']);
  const merged = printed.indexOf('Merged #7 as m3rge.');
  expect(printed.slice(merged + 1, merged + 3)).toEqual(['release: released', 'deploy: 0']);
  expect(gh.calls).toContain('git show origin/main:clutch.yaml');
  expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`);
  expect(gh.calls.some((call) => call.includes('workflow') || call.startsWith('gh run'))).toBe(
    false,
  );
  expect(printed).toContain('Merged #7 as m3rge.');
  // Local CI's push mode posts main's statuses. The report never waits for them.
  expect(printed.at(-1)).toStartWith('Local CI on main at mainsha: validate success.');
});

test('under Sprig, merge skips the release and the deploy, and says the promoter ships main', async () => {
  const gh = inSession(
    'automerge:\n  mode: on\n  step: medium\nsprig:\n  land: medium\n  verified: green\n',
    tipMoves,
  );
  const ship = FakeRun.fakeShip({ outcome: 'released' });
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(['merge', '7'], gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  expect(ship.calls).toEqual([]);
  expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`);
  const merged = printed.indexOf('Merged #7 as m3rge.');
  expect(printed[merged + 1]).toBe(
    'Sprig is on: the promoter verifies main, moves `green` to it, then releases and deploys it. This merge does not release or deploy.',
  );
  expect(printed.at(-1)).toStartWith('Local CI on main at mainsha: validate success.');
});

test('merge holds a PR that the default branch settings do not let through, and exits 3', async () => {
  for (const [config, answers] of [
    ['automerge:\n  mode: off\n', []],
    [
      'automerge:\n  mode: on\n  step: medium\n',
      [['gh api repos/eggdev/clutch/pulls/7 --jq .title', { out: 'feat!: drop the flag\n' }]],
    ],
  ] as [string, [string, Partial<Result>][]][]) {
    const gh = inSession(config, answers);
    const ship = FakeRun.fakeShip();
    const { code, printed } = await MergeFake.printing(() =>
      Pr.runPr(['merge', '7'], gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
    );
    expect(code).toBe(3);
    expect(ship.calls).toEqual([]);
    expect(printed.join('\n')).toContain('#7 waits for the owner.');
    // The owner opened the PR, so GitHub forbids their approval: the owner's word in the thread lifts it.
    expect(printed.join('\n')).toContain('run `bun run pr merge 7 --owner`');
    expect(printed.join('\n')).not.toContain('approve link');
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge refuses a PR that is already merged, and never releases or deploys outside its own merge', async () => {
  const merged: [string, Partial<Result>] = [
    'gh pr view 17',
    {
      out: JSON.stringify({
        state: 'MERGED',
        mergeCommit: { oid: 'm3rge' },
        baseRefName: 'main',
        headRefName: 'cl-027',
        headRefOid: 'h3ad',
      }),
    },
  ];
  const gh = FakeRun.fake([FakeRun.trunk, merged]);
  const ship = FakeRun.fakeShip();
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(['merge', '17'], gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
  );
  expect(code).toBe(1);
  expect(printed).toEqual([
    '#17 is already merged. To publish, run `bun run release`; to deploy main, run `bun tools/deploy.ts deploy`.',
  ]);
  expect(ship.calls).toEqual([]);
  expect(gh.calls.some((call) => call.startsWith('gh pr merge') || call.startsWith('git'))).toBe(
    false,
  );
});

test('a failed read of main after the merge is only a note', async () => {
  const gh = MergeFake.mergingWithFinding(
    [],
    [['gh api repos/acme/shop/commits/main', { ok: false, err: 'HTTP 502' }]],
  );
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(
      ['merge', '17', '--owner'],
      gh.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  );
  expect(code).toBe(0);
  expect(printed.at(-1)).toStartWith('Could not read local CI on main:');
});

test('a failed release or deploy after the merge exits 1, still runs the other step, and says what to run by hand', async () => {
  for (const options of [
    { throws: 'release' },
    { outcome: 'raced' },
    { throws: 'deploy' },
    { code: 1 },
  ] as Parameters<typeof FakeRun.fakeShip>[0][]) {
    const gh = inSession('automerge:\n  mode: on\n  step: medium\n', tipMoves);
    const ship = FakeRun.fakeShip(options);
    const { code, printed } = await MergeFake.printing(() =>
      Pr.runPr(['merge', '7'], gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
    );
    expect(code).toBe(1);
    expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${AutoMergeFake.head}`);
    expect(ship.calls).toEqual(['release', 'deploy t1p']);
    const text = printed.join('\n');
    if (options?.throws) {
      expect(text).toContain(`The ${options.throws} failed: the`);
    }
    expect(text).toContain(
      'The PR is merged. Fix what the lines above name. To publish, run `bun run release`; to deploy main, run `bun tools/deploy.ts deploy`.',
    );
    // main is still reported after a failed step.
    expect(printed.at(-1)).toStartWith('Local CI on main at mainsha:');
  }
});

test('pr merge without release and deploy steps never publishes, and exits 1', async () => {
  const gh = inSession('automerge:\n  mode: on\n  step: medium\n');
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(['merge', '7'], gh.run, FakeRun.noWrite, FakeRun.fakeClock()),
  );
  expect(code).toBe(1);
  expect(printed).toContain('The release failed: this run of pr merge has no release step');
  expect(printed).toContain('The deploy failed: this run of pr merge has no deploy step');
});
