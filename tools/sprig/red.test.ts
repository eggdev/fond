import { afterEach, expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { world } from '@tools/sprig/fake-world';
import type { World } from '@tools/sprig/fake-world';
import * as Promote from '@tools/sprig/promote';

let open: World[] = [];
afterEach(async () => {
  await Promise.all(open.map((each) => each.cleanup()));
  open = [];
});

/** A world with two required checks, whose verified branch is at the first commit. */
async function started() {
  const w = await world({ required: ['validate', 'journeys'] });
  open.push(w);
  w.setVerified(w.tip());
  return w;
}

const short = (sha: string) => sha.slice(0, 7);

/** The message of main's tip, as the remote has it. */
const tipMessage = (w: World) => {
  w.git(w.clone, 'fetch', '--quiet', 'origin');
  return w.git(w.clone, 'log', '-1', '--format=%B', 'origin/main');
};

test('a first red reruns the failed check once, and a green rerun promotes', async () => {
  const w = await started();
  const a = await w.land();
  w.post(a, 'journeys', 'success');
  w.red(a);
  await Promote.tick(w.context);
  expect(w.tests).toEqual([`${short(a)} validate`]);
  expect(w.lines).toEqual([`Rerunning validate at ${short(a)}: one red run can be a flake.`]);
  // The next tick, before the rerun posts, asks for nothing more.
  await Promote.tick(w.context);
  expect(w.tests).toHaveLength(1);
  w.post(a, 'validate', 'success');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
});

test('a red rerun of the first change after verified reverts that landing', async () => {
  const w = await started();
  const a = await w.land({ 'app.txt': 'one\nTWO\nthree\n' });
  w.red(a);
  await Promote.tick(w.context);
  w.red(a);
  await Promote.tick(w.context);
  const revert = w.main();
  expect(revert).not.toBe(a);
  expect(tipMessage(w)).toBe(
    [
      'Revert "Land clutch/change-1"',
      '',
      `This reverts commit ${a}.`,
      '',
      `Sprig-Revert: ${a}`,
      `Reason: validate red at ${a}`,
    ].join('\n'),
  );
  w.git(w.clone, 'switch', '--quiet', '--detach', 'origin/main');
  expect(await readFile(path.join(w.clone, 'app.txt'), 'utf-8')).toBe('one\ntwo\nthree\n');
  expect(
    await readFile(path.join(w.clone, `.changeset/sprig-revert-${short(a)}.md`), 'utf-8'),
  ).toBe('---\n\'shop\': patch\n---\n\nRevert "Land clutch/change-1"\n');
  expect(w.lines).toContain(
    `Reverted ${short(a)} (Land clutch/change-1) as ${short(revert)}: validate red at ${a}.`,
  );
  expect(w.lines).toContain(
    'The reverted landing came from clutch/change-1 for CL-1. Fix it there, then land it again.',
  );
  const issue = w.calls.find((call) => call.startsWith('gh issue create'));
  expect(issue).toContain(
    '--title Tighten risk? the landing of clutch/change-1 was reverted after it landed',
  );
  expect(issue).toContain('--label risk-tighten');
  expect(issue).toContain('`app.txt`: medium (**)');
  // The revert answers the red, so its green check promotes it past the red.
  w.green(revert);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(revert);
});

test('a red rerun after several changes bisects, narrowing over the ticks, then reverts a PR merge', async () => {
  const w = await started();
  const a = await w.land();
  const b = await w.pull(12);
  const c = await w.land();
  const d = await w.land();
  w.red(d);
  await Promote.tick(w.context);
  w.red(d);
  await Promote.tick(w.context);
  // Four candidates: the middle one is b.
  expect(w.tests.at(-1)).toBe(`${short(b)} validate`);
  expect(w.lines.at(-1)).toBe(
    `Bisect: testing validate at ${short(b)}, the middle of 4 candidates after ${short(w.verified())}.`,
  );
  // Nothing new: the bisect waits.
  await Promote.tick(w.context);
  expect(w.tests).toHaveLength(2);
  w.red(b);
  await Promote.tick(w.context);
  expect(w.lines).toContain(`Bisect: validate is red at ${short(b)}.`);
  expect(w.tests.at(-1)).toBe(`${short(a)} validate`);
  w.post(a, 'validate', 'success');
  await Promote.tick(w.context);
  expect(w.lines).toContain(`Bisect: validate is green at ${short(a)}.`);
  expect(tipMessage(w)).toStartWith(`Revert "Merge pull request #12 from eggdev/pr-12"`);
  expect(w.calls).toContain(
    `gh pr comment 12 --repo acme/shop --body Sprig reverted this PR on the default branch in https://github.com/acme/shop/commit/${w.main()}: validate red at ${d}. Fix it, then land or merge it again.`,
  );
  const issue = w.calls.find((call) => call.startsWith('gh issue create'));
  expect(issue).toContain('Tighten risk? #12 was reverted after it landed');
  expect(c).not.toBe(d);
});

test('a revert that conflicts asks the owner once, and the promoter stops until main is green', async () => {
  const w = await started();
  const a = await w.land({ 'app.txt': 'one\nA\nthree\n' });
  const b = await w.land({ 'app.txt': 'one\nB\nthree\n' });
  w.red(b);
  await Promote.tick(w.context);
  w.red(b);
  await Promote.tick(w.context);
  // Two candidates: a is tested.
  expect(w.tests.at(-1)).toBe(`${short(a)} validate`);
  w.red(a);
  await Promote.tick(w.context);
  const title = `Sprig stopped: main is red at ${short(b)}`;
  expect(w.asked).toEqual([title]);
  expect(w.lines.at(-1)).toBe(
    `Asked the owner: the revert of ${short(a)} (Land clutch/change-1) conflicts with a later change. Sprig promotes nothing until main is green.`,
  );
  expect(w.main()).toBe(b);
  const before = w.lines.length;
  await Promote.tick(w.context);
  await Promote.tick(w.context);
  expect(w.lines).toHaveLength(before);
  expect(w.calls.filter((call) => call.startsWith('gh issue create'))).toHaveLength(0);
  // The owner fixes forward, and main turns green.
  const fix = await w.push('fix: app', { 'app.txt': 'one\ntwo\nthree\n' });
  w.green(fix);
  await Promote.tick(w.context);
  expect(w.lines).toContain(`main is green again at ${short(fix)}. Sprig resumes.`);
  expect(w.verified()).toBe(fix);
});

test('a culprit that is itself a revert asks the owner', async () => {
  const w = await started();
  const a = await w.push('revert: feat: something', { 'app.txt': 'one\n' });
  w.red(a);
  await Promote.tick(w.context);
  w.red(a);
  await Promote.tick(w.context);
  expect(w.asked).toEqual([`Sprig stopped: main is red at ${short(a)}`]);
  expect(w.main()).toBe(a);
});

test('main red for over 60 minutes asks the owner', async () => {
  const w = await started();
  const a = await w.land();
  w.red(a);
  await Promote.tick(w.context);
  await w.clock.sleep(61 * 60 * 1000);
  await Promote.tick(w.context);
  expect(w.asked).toEqual([`Sprig stopped: main is red at ${short(a)}`]);
  expect(w.lines.at(-1)).toContain('main has been red for over 60 minutes');
});
