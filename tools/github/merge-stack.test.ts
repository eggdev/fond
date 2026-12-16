import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as FakeRun from '@tools/github/fake-run';
import * as MergeFake from '@tools/github/merge-fake';
import * as Pr from '@tools/github/pr';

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

/** GitHub's answer to a plain merge of a PR in a linked stack. */
const stacked =
  'GraphQL: This pull request is part of a stack and must be merged using the asynchronous merge REST API.';
const pinned = `gh pr merge 17 --merge --match-head-commit ${MergeFake.headSha}`;
const unstack = 'gh api --method POST repos/{owner}/{repo}/stacks/487/unstack';
const merges = (calls: string[]) => calls.filter((call) => call.startsWith('gh pr merge'));
/** No call merges around the pin: no asynchronous merge API and no `gh stack`. */
const unpinned = (calls: string[]) =>
  calls.some((call) => call.includes('merge-async') || call.startsWith('gh stack'));
const owner = ['merge', '17', '--owner'];

test('the bottom PR of a linked stack is unlinked, merged at its pinned head, and the next PR points at main', async () => {
  const gh = MergeFake.mergingWithFinding(
    [],
    [
      [pinned, [{ ok: false, err: stacked }, { ok: true }]],
      ['gh api repos/{owner}/{repo}/pulls/17 --jq .stack.number', { out: '487\n' }],
      ['gh pr list --state open --base cl-027', { out: '[{"number":18}]' }],
    ],
  );
  const ship = FakeRun.fakeShip();
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(owner, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  // The same pin before and after the unlink.
  expect(merges(gh.calls)).toEqual([pinned, pinned]);
  const [first, second] = [gh.calls.indexOf(pinned), gh.calls.lastIndexOf(pinned)];
  expect(gh.calls.indexOf(unstack)).toBeGreaterThan(first);
  expect(gh.calls.indexOf(unstack)).toBeLessThan(second);
  expect(gh.calls.indexOf('gh pr edit 18 --base main')).toBeGreaterThan(second);
  expect(unpinned(gh.calls)).toBe(false);
  expect(printed).toContain(
    'Unlinked GitHub stack 487, so #17 merges plainly at its checked head.',
  );
  expect(printed).toContain('Pointed #18 at main.');
  expect(ship.calls[0]).toBe('release');
});

test('a PR above the bottom of its stack is refused, with the bottom PR to merge first', async () => {
  const gh = MergeFake.mergingWithFinding(
    [],
    [
      MergeFake.openPr('17', MergeFake.headSha, { baseRefName: 'cl-026' }),
      [
        'gh pr list --state open --head cl-026',
        { out: '[{"number":16,"baseRefName":"cl-025","url":"u16","isDraft":false}]' },
      ],
      [
        'gh pr list --state open --head cl-025',
        { out: '[{"number":15,"baseRefName":"main","url":"u15","isDraft":false}]' },
      ],
    ],
  );
  for (const args of [['merge', '17'], owner]) {
    await expect(
      Pr.runPr(args, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), FakeRun.fakeShip().after),
    ).rejects.toThrow(
      '#17 is not the bottom of its stack: #15 is. Merge #15 first with `bun run pr merge 15`. Each merge points the next PR at main, so the stack merges from the bottom up.',
    );
  }
  expect(
    gh.calls.some(
      (call) =>
        call.startsWith('gh pr merge') || call.startsWith('gh pr edit') || call.includes('stacks'),
    ),
  ).toBe(false);
});

test('the bottom PR of a plain chain merges at once, and each PR on its branch points at main', async () => {
  const gh = MergeFake.mergingWithFinding(
    [],
    [
      ['gh pr list --state open --base cl-027', { out: '[{"number":18},{"number":19}]' }],
      ['gh pr edit 19', { ok: false, err: 'HTTP 422' }],
    ],
  );
  const ship = FakeRun.fakeShip();
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(owner, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
  );
  // The merge happened, so a retarget that fails is a note and the release still runs.
  expect(code).toBe(0);
  expect(merges(gh.calls)).toEqual([pinned]);
  expect(gh.calls.some((call) => call.includes('stacks'))).toBe(false);
  expect(gh.calls).toContain('gh pr edit 18 --base main');
  expect(gh.calls).toContain('gh pr edit 19 --base main');
  expect(printed).toContain('Pointed #18 at main.');
  expect(printed).toContain(
    'Could not point #19 at main: HTTP 422. `bun run pr merge 19` points it there before its merge.',
  );
  expect(ship.calls).toHaveLength(2);
});

test('a PR whose base already merged points at main, waits for GitHub to say it merges, then merges', async () => {
  const onMerged = MergeFake.openPr('17', MergeFake.headSha, { baseRefName: 'cl-026' })[1];
  const onMain = MergeFake.openPr('17', MergeFake.headSha)[1];
  const gh = MergeFake.mergingWithFinding(
    [],
    [
      ['gh pr view 17 --json mergeCommit', { out: 'm3rge' }],
      ['gh pr view 17 --json mergeable', [{ out: 'UNKNOWN\n' }, { out: 'MERGEABLE\n' }]],
      ['gh pr view 17', [onMerged, onMain]],
      ['gh api repos/{owner}/{repo}/compare/main...cl-026', { out: '0\n' }],
    ],
  );
  const clock = FakeRun.fakeClock();
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(owner, gh.run, FakeRun.noWrite, clock, FakeRun.fakeShip().after),
  );
  expect(code).toBe(0);
  expect(printed).toContain('#17 targeted cl-026, which main already holds. It now targets main.');
  expect(gh.calls.indexOf('gh pr edit 17 --base main')).toBeLessThan(gh.calls.indexOf(pinned));
  expect(clock.slept).toBeGreaterThan(0);
  expect(merges(gh.calls)).toEqual([pinned]);
});

test('a PR whose base has no open PR and is not in main is refused', async () => {
  const gh = MergeFake.mergingWithFinding(
    [],
    [
      MergeFake.openPr('17', MergeFake.headSha, { baseRefName: 'cl-026' }),
      ['gh api repos/{owner}/{repo}/compare/main...cl-026', { out: '3\n' }],
    ],
  );
  await expect(
    Pr.runPr(owner, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), FakeRun.fakeShip().after),
  ).rejects.toThrow(
    '#17 targets cl-026, which has no open PR and is not in main. Open or merge the PR of cl-026 first.',
  );
  expect(
    gh.calls.some((call) => call.startsWith('gh pr merge') || call.startsWith('gh pr edit')),
  ).toBe(false);
});

test('a merge that GitHub still refuses after the unlink fails, and points no PR at main', async () => {
  const gh = MergeFake.mergingWithFinding(
    [],
    [
      [
        pinned,
        [
          { ok: false, err: stacked },
          { ok: false, err: 'Head branch was modified' },
        ],
      ],
      ['gh api repos/{owner}/{repo}/pulls/17 --jq .stack.number', { out: '487\n' }],
      ['gh pr list --state open --base cl-027', { out: '[{"number":18}]' }],
    ],
  );
  await expect(
    Pr.runPr(owner, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), FakeRun.fakeShip().after),
  ).rejects.toThrow('gh pr merge 17 failed: Head branch was modified');
  expect(gh.calls.some((call) => call.startsWith('gh pr edit'))).toBe(false);
  expect(unpinned(gh.calls)).toBe(false);
});
