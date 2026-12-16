import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import * as Failures from '@tools/github/failures';
import * as FakeRun from '@tools/github/fake-run';
import * as LocalCi from '@tools/github/local-ci';
import * as Pr from '@tools/github/pr';
import type { Result } from '@tools/github/stack';
import * as Status from '@tools/github/status';

const head = 'abc1234def000000000000000000000000000000';
const check = (name: string, conclusion: string, status = 'COMPLETED') => ({
  __typename: 'CheckRun',
  name,
  status,
  conclusion,
  detailsUrl: `https://github.com/o/r/actions/runs/1/job/${name.length}`,
});
const view = (rollup: object[]) => ({
  out: JSON.stringify({
    number: 7,
    url: 'https://github.com/o/r/pull/7',
    state: 'OPEN',
    headRefOid: head,
    baseRefName: 'main',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    statusCheckRollup: rollup,
  }),
});
const rules: [string, Partial<Result>] = [
  'gh api repos/{owner}/{repo}/rules/branches/main',
  { out: '["validate"]' },
];
const comments = (...bodies: string[]) => FakeRun.commentsOf('7', ...bodies);

/** Local CI's state folder for each test, so `pr wait` reads its job logs there. */
let state = '';
const saved = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  state = await mkdtemp(path.join(tmpdir(), 'local-ci-state-'));
  process.env['XDG_STATE_HOME'] = state;
});
afterEach(async () => {
  if (saved === undefined) {
    delete process.env['XDG_STATE_HOME'];
  } else {
    process.env['XDG_STATE_HOME'] = saved;
  }
  await rm(state, { recursive: true, force: true });
});

test('status reads the checks, the dry run and the merge state', async () => {
  const gh = FakeRun.fake([
    ['gh pr view 7', view([check('validate', 'SUCCESS')])],
    rules,
    comments(
      `${AutoMergeRules.marker(head)}\n**Auto-merge dry run:** this pull request would not auto-merge at abc1234.`,
    ),
  ]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status).toMatchObject({
    head,
    mergeable: 'MERGEABLE',
    required: [{ name: 'validate', state: 'pass' }],
    dryRun: 'would not',
    ready: true,
  });
});

test('a required check that has not started is pending, so the PR is not ready', async () => {
  const gh = FakeRun.fake([['gh pr view 7', view([])], rules, comments()]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status.required[0]).toMatchObject({ name: 'validate', state: 'pending' });
  expect(status).toMatchObject({ counts: { pending: 1 }, dryRun: null, ready: false });
});

/** The one GraphQL query of a wait tick, with the head and the checks of a `gh pr view` answer. */
const light = (answer: Partial<Result>): Partial<Result> => {
  const pr = JSON.parse(answer.out ?? '{}') as {
    headRefOid: string;
    headRefName?: string;
    statusCheckRollup: object[];
  };
  const rollup = { statusCheckRollup: { contexts: { nodes: pr.statusCheckRollup } } };
  const pullRequest = {
    headRefOid: pr.headRefOid,
    headRefName: pr.headRefName ?? '',
    commits: { nodes: [{ commit: rollup }] },
  };
  return { out: JSON.stringify({ data: { repository: { pullRequest } } }) };
};

test('wait polls until no check is pending, and stops at the timeout', async () => {
  const pending = view([check('validate', '', 'IN_PROGRESS')]);
  const done = view([check('validate', 'FAILURE')]);
  const gh = FakeRun.fake([
    ['gh pr view 7', [pending, done]],
    ['gh api graphql', [light(pending), light(done)]],
    rules,
    comments(),
  ]);
  const clock = FakeRun.fakeClock();
  expect(await Pr.runPr(['wait', '7', '--json'], gh.run, FakeRun.noWrite, clock)).toBe(1);
  // A minute, then twice as long.
  expect(clock.slept).toBe(180_000);

  const stuck = FakeRun.fake([
    ['gh pr view 7', pending],
    ['gh api graphql', light(pending)],
    rules,
    comments(),
  ]);
  expect(
    await Pr.runPr(
      ['wait', '7', '--timeout', '60s'],
      stuck.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
    ),
  ).toBe(2);
});

/** A failed validate job, as local CI's `act` writes it. */
const actLog = [
  '[CI/validate] ⭐ Run Main bun install --frozen-lockfile',
  '[CI/validate]   ✅  Success - Main bun install --frozen-lockfile [3s]',
  '[CI/validate] ⭐ Run Main validate',
  '[CI/validate]   | \u001B[32m✔\u001B[39m  nx run clutch:lint',
  '[CI/validate]   ❓  ::group::❌ > nx run clutch:check-changeset',
  '[CI/validate]   | ',
  '[CI/validate]   | Changeset check failed.',
  '[CI/validate]   ❓  ::endgroup::',
  '[CI/validate]   | Failed tasks:',
  '[CI/validate]   | ',
  '[CI/validate]   | - clutch:check-changeset',
  '[CI/validate]   | ',
  '[CI/validate]   | error: script "validate" exited with code 1',
  '[CI/validate]   ❌  Failure - Main validate [1m52s]',
  '[CI/validate] ⭐ Run Post jdx/mise-action@6be3c7e',
  '[CI/validate] 🏁  Job failed',
].join('\n');

test('a local CI log names the failed step and each failed Nx task with its own output', () => {
  const read = Failures.readJobLog(actLog);
  expect(read.step).toBe('validate');
  expect(read.tasks).toEqual([
    { name: 'clutch:check-changeset', output: 'Changeset check failed.', observed: false },
  ]);
  expect(read.tail).toContain('error: script "validate" exited with code 1');
  expect(read.tail).not.toContain('\u001B[');
  expect(read.tail).not.toContain('Job failed');
});

test('a real validate log gives every failed task, and marks the observed one', async () => {
  // Cut from local CI's log of validate on 3a36638. clutch:test failed, a test inside it printed
  // its own Nx failure (fake:check-fails), and check-sentences failed as observed.
  const read = Failures.readJobLog(await Bun.file(`${import.meta.dir}/failures.test.log`).text());
  expect(read.step).toBe('validate');
  expect(read.tasks.map(({ name, observed }) => ({ name, observed }))).toEqual([
    { name: 'clutch:test', observed: false },
    { name: 'clutch:check-sentences', observed: true },
  ]);
  expect(read.tasks[1]?.output).toContain('Sentence length check failed (1).');
  const text = Failures.renderFailures([{ check: 'validate', log: 'validate.log', ...read }]);
  expect(text).toContain('-- Nx task clutch:test failed:\n');
  expect(text).toContain(
    '-- Nx task clutch:check-sentences failed (observed: it does not fail validate):',
  );
});

test('failures reads the local CI log of each failed check only, and says where a log is missing', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'local-ci-logs-'));
  try {
    const log = LocalCi.logOf(root, 'o/r', head, 'validate');
    await mkdir(path.dirname(log), { recursive: true });
    await writeFile(log, actLog);
    const found = await Failures.failures(
      [
        { name: 'validate', state: 'fail', url: '' },
        { name: 'journeys', state: 'fail', url: '' },
        { name: 'secrets', state: 'pass', url: '' },
      ],
      { repo: 'o/r', sha: head, root },
    );
    const text = Failures.renderFailures(found);
    expect(text).toContain(`== validate, step: validate\n${log}`);
    expect(text).toContain('-- Nx task clutch:check-changeset failed:\nChangeset check failed.');
    expect(text).toContain('== journeys');
    expect(text).toContain('No local CI log on this machine.');
    expect(text).not.toContain('secrets');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the log root follows XDG_STATE_HOME, as local CI does', () => {
  expect(LocalCi.logRoot({ XDG_STATE_HOME: '/state' })).toBe('/state/local-ci/logs');
  expect(LocalCi.logOf('/state/local-ci/logs', 'o/r', 'abc', 'validate')).toBe(
    '/state/local-ci/logs/o__r/abc/validate.log',
  );
});

test('pr failures reads the PR head and the repository, and prints the report', async () => {
  const gh = FakeRun.fake([
    ['gh pr view 7', view([check('validate', 'SUCCESS')])],
    rules,
    comments(),
    ['gh repo view', { out: 'o/r\n' }],
  ]);
  const logged: string[] = [];
  const original = console.log;
  console.log = (text: string) => logged.push(text);
  try {
    expect(await Pr.runPr(['failures', '7'], gh.run, FakeRun.noWrite)).toBe(0);
  } finally {
    console.log = original;
  }
  expect(logged).toEqual(['No check failed.']);
});

const pull7: [string, Partial<Result>] = [
  'gh pr view 7',
  {
    out: JSON.stringify({
      number: 7,
      url: 'https://github.com/o/r/pull/7',
      title: 'feat: x (CL-117)',
      body: '',
      headRefName: 'clutch/cl-117-pr-lifecycle',
      baseRefName: 'main',
    }),
  },
];
const tracked = (status: string, pr = ''): [string, Partial<Result>] => [
  'bun tools/clutch.ts issues --json',
  {
    out: JSON.stringify({
      issues: [{ id: 'CL-117', status, pr, file: '.clutch/issues/CL-117.md' }],
    }),
  },
];

test('ready marks the issue done through tools/clutch.ts, and commits only the issue file', async () => {
  const gh = FakeRun.fake([
    pull7,
    ['git branch --show-current', { out: 'clutch/cl-117-pr-lifecycle\n' }],
    tracked('in_progress'),
  ]);
  expect(await Pr.runPr(['ready', 'CL-117', '7'], gh.run, FakeRun.noWrite)).toBe(0);
  expect(gh.calls.slice(-4)).toEqual([
    'bun tools/clutch.ts issues set CL-117 done --pr https://github.com/o/r/pull/7',
    'git add .clutch/issues/CL-117.md',
    'git commit --quiet --message chore(tracker): mark CL-117 done -- .clutch/issues/CL-117.md',
    'git push origin HEAD',
  ]);
  // The release regenerates the tracker on the default branch, never a PR.
  expect(gh.calls).not.toContain('bun tools/clutch.ts issues --write');
});

test('ready makes no commit and no push when the issue is already done with this link', async () => {
  const gh = FakeRun.fake([
    pull7,
    ['git branch --show-current', { out: 'clutch/cl-117-pr-lifecycle\n' }],
    tracked('done', 'https://github.com/o/r/pull/7'),
  ]);
  expect(await Pr.runPr(['ready', 'CL-117', '7'], gh.run, FakeRun.noWrite)).toBe(0);
  expect(gh.calls.some((call) => call.includes(' issues set '))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('git commit'))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('git push'))).toBe(false);
});

test('wait keeps waiting while GitHub still shows an older head than the checkout', async () => {
  const old = {
    ...JSON.parse(view([check('validate', 'SUCCESS')]).out),
    headRefName: 'clutch/cl-122-x',
  };
  const newer = 'ee99990000000000000000000000000000000000';
  const fresh = { ...old, headRefOid: newer };
  const gh = FakeRun.fake([
    ['gh pr view 7', [{ out: JSON.stringify(old) }, { out: JSON.stringify(fresh) }]],
    ['gh api graphql', light({ out: JSON.stringify(fresh) })],
    rules,
    comments(),
    ['git branch --show-current', { out: 'clutch/cl-122-x\n' }],
    ['git rev-parse HEAD', { out: `${newer}\n` }],
  ]);
  const clock = FakeRun.fakeClock();
  const original = console.log;
  console.log = () => {};
  try {
    expect(await Pr.runPr(['wait', '7'], gh.run, FakeRun.noWrite, clock)).toBe(0);
  } finally {
    console.log = original;
  }
  // The first read saw the old head, so wait paused once, a minute, before it trusted the checks.
  expect(clock.slept).toBe(60_000);
});

test('a required code-owner review keeps a green PR from ready', async () => {
  const blocked = {
    ...JSON.parse(view([check('validate', 'SUCCESS')]).out),
    reviewDecision: 'REVIEW_REQUIRED',
  };
  const gh = FakeRun.fake([['gh pr view 7', { out: JSON.stringify(blocked) }], rules, comments()]);
  expect(await Status.prStatus(gh.run, '7')).toMatchObject({
    review: 'REVIEW_REQUIRED',
    ready: false,
  });
});

test('a merge state that a rule blocks keeps a green PR from ready', async () => {
  const blocked = {
    ...JSON.parse(view([check('validate', 'SUCCESS')]).out),
    mergeStateStatus: 'BLOCKED',
  };
  const gh = FakeRun.fake([['gh pr view 7', { out: JSON.stringify(blocked) }], rules, comments()]);
  expect(await Status.prStatus(gh.run, '7')).toMatchObject({
    review: 'BLOCKED by a rule',
    ready: false,
  });
});
