import { afterEach, expect, test } from 'bun:test';

import { world } from '@tools/sprig/fake-world';
import type { World } from '@tools/sprig/fake-world';
import * as Promote from '@tools/sprig/promote';

let open: World[] = [];
afterEach(async () => {
  await Promise.all(open.map((each) => each.cleanup()));
  open = [];
});

async function made(options: Parameters<typeof world>[0] = {}) {
  const created = await world(options);
  open.push(created);
  return created;
}

/** A world whose verified branch is at the first commit. */
async function started(options: Parameters<typeof world>[0] = {}) {
  const w = await made(options);
  w.setVerified(w.tip());
  return w;
}

const short = (sha: string) => sha.slice(0, 7);

test('a missing verified branch starts at the newest commit whose checks all passed', async () => {
  const w = await made();
  const first = w.tip();
  w.green(first);
  const second = await w.land();
  await Promote.tick(w.context);
  expect(w.verified()).toBe(first);
  expect(w.lines).toEqual([
    `Created verified at ${short(first)}, the newest commit of main whose checks all passed.`,
  ]);
  w.red(second);
  w.lines.length = 0;
  const empty = await made();
  await Promote.tick(empty.context);
  expect(empty.verified()).toBe('');
  expect(empty.lines[0]).toContain('so verified waits');
});

test('the newest green commit is promoted, past commits that local CI skipped', async () => {
  const w = await started();
  const a = await w.land();
  await w.land();
  const c = await w.land();
  // Local CI coalesced to the newest tip, so only a and c ran.
  w.green(a);
  w.green(c);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(c);
  expect(w.lines[0]).toBe(`Promoted verified to ${short(c)} (Land clutch/change-3), 3 commits on.`);
  // The verified tip is main's tip, so it releases.
  expect(w.releases).toEqual([c]);
  // clutch.yaml names no deploy, so nothing deploys.
  expect(w.deploys).toEqual([]);
});

test('a PR needs only validate, and main is judged on the checks that run after the merge too', async () => {
  const w = await started({
    required: ['validate'],
    yaml: 'sprig:\n  land: medium\n  verified: verified\n  main_checks: [validate, journeys, sast]\n',
  });
  const start = w.tip();
  const a = await w.land();
  // validate alone is not enough: journeys and sast have not run on main yet.
  w.green(a, ['validate']);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(start);
  // A journey that fails after the merge makes the commit red, and the promoter reruns it.
  w.post(a, 'sast', 'success');
  w.post(a, 'journeys', 'failure');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(start);
  expect(w.tests).toEqual([`${short(a)} journeys`]);
  w.post(a, 'journeys', 'success');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
});

test('Actions check runs verify main, and a newer local CI rerun answers a red one', async () => {
  const w = await started({ required: ['validate'] });
  const start = w.tip();
  const a = await w.land();
  const actions = { app: 'github-actions' };
  w.post(a, 'validate', 'failure', actions);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(start);
  expect(w.tests).toEqual([`${short(a)} validate`]);
  // Local CI's rerun passes after the Actions run failed, so the commit is green.
  w.post(a, 'validate', 'success');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
  // A check run of another app proves nothing.
  const b = await w.land();
  w.post(b, 'validate', 'success', { app: 'someone-else' });
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
  // A skipped Actions run proves nothing either.
  w.post(b, 'validate', 'skipped', actions);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
  w.post(b, 'validate', 'success', actions);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(b);
});

test('nothing is promoted past a red commit', async () => {
  const w = await started();
  const start = w.tip();
  const a = await w.land();
  const b = await w.land();
  w.red(a);
  w.green(b);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(start);
  expect(w.releases).toEqual([]);
  expect(w.tests).toEqual([`${short(a)} validate`]);
});

test('a status from another login neither promotes nor reverts', async () => {
  const w = await started();
  const start = w.tip();
  const a = await w.land();
  w.post(a, 'validate', 'success', { login: 'mallory' });
  await Promote.tick(w.context);
  expect(w.verified()).toBe(start);
  const b = await w.land();
  w.post(b, 'validate', 'failure', { login: 'mallory' });
  await Promote.tick(w.context);
  expect(w.tests).toEqual([]);
  expect(w.lines).toEqual([]);
  // A cancelled run is no red either.
  w.post(b, 'validate', 'error', { description: 'Cancelled by a newer commit' });
  await Promote.tick(w.context);
  expect(w.tests).toEqual([]);
  // Nor is a fault of local CI itself, however often it repeats: it never reverts.
  for (let round = 0; round < 3; round += 1) {
    w.post(b, 'validate', 'error', { description: 'Local CI could not run the job' });
    await Promote.tick(w.context);
  }
  expect(w.tests).toEqual([]);
  expect(w.verified()).toBe(start);
});

test('a trusted release commit inherits its parent, so it promotes with no CI run', async () => {
  const w = await started();
  const a = await w.land();
  w.green(a);
  w.releaseOutcome('released');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
  expect(w.lines.at(-1)).toBe(
    'The deploy waits for the release commit, which the next tick promotes.',
  );
  const released = await w.release('1.0.1');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(released);
  // A release commit at the tip does not release again.
  expect(w.releases).toEqual([a]);
});

test('a release commit that changes more than release output waits for its checks', async () => {
  const w = await started();
  const a = await w.land();
  w.green(a);
  await Promote.tick(w.context);
  const sneaky = await w.release('1.0.1', { 'app.txt': 'changed\n' });
  await Promote.tick(w.context);
  expect(w.verified()).toBe(a);
  w.green(sneaky);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(sneaky);
  // A version bump that also edits another field of package.json is not trusted either.
  const bump = await w.push('chore(release): v1.0.2', {
    'package.json': '{\n  "name": "other",\n  "version": "1.0.2"\n}\n',
  });
  await Promote.tick(w.context);
  expect(w.verified()).toBe(sneaky);
  w.green(bump);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(bump);
});

test('the release runs only on quiet green, and the deploy follows each promotion', async () => {
  const w = await started({
    yaml: 'sprig:\n  land: medium\ndeploy:\n  command: [ship]\n  url: https://x.test\n',
  });
  const a = await w.land();
  const b = await w.land();
  w.green(a);
  await Promote.tick(w.context);
  // b has no verdict yet, so verified lags main: no release, and a deploys.
  expect(w.verified()).toBe(a);
  expect(w.releases).toEqual([]);
  expect(w.deploys).toEqual([a]);
  w.green(b);
  await Promote.tick(w.context);
  expect(w.releases).toEqual([b]);
  // Nothing to release, so b deploys now.
  expect(w.deploys).toEqual([a, b]);
  expect(w.lines.at(-1)).toBe(`Deployed ${short(b)}.`);
});

test('a raced release lands nothing, and the deploy goes ahead', async () => {
  const w = await started({
    yaml: 'sprig:\n  land: medium\ndeploy:\n  command: [ship]\n  url: https://x.test\n',
  });
  const a = await w.land();
  w.green(a);
  w.releaseOutcome('raced');
  await Promote.tick(w.context);
  expect(w.releases).toEqual([a]);
  expect(w.deploys).toEqual([a]);
});

test('the verified branch never moves backward', async () => {
  const w = await started();
  const a = await w.land();
  const b = await w.land();
  w.green(b);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(b);
  // A later green on an older commit changes nothing.
  w.green(a);
  await Promote.tick(w.context);
  expect(w.verified()).toBe(b);
  // A verified branch that is not on main is left alone.
  w.git(w.dev, 'switch', '--quiet', '-c', 'side', a);
  w.git(w.dev, 'commit', '--quiet', '--allow-empty', '-m', 'feat: side');
  const side = w.git(w.dev, 'rev-parse', 'HEAD');
  w.git(w.dev, 'push', '--quiet', '--force', 'origin', `${side}:refs/heads/verified`);
  w.git(w.dev, 'switch', '--quiet', 'main');
  await Promote.tick(w.context);
  expect(w.verified()).toBe(side);
  expect(w.lines.at(-1)).toContain('is not on main, so the promoter does nothing');
});

test('with Sprig off, the promoter does nothing', async () => {
  const w = await made({ yaml: 'sprig:\n  land: off\n' });
  w.green(w.tip());
  await Promote.tick(w.context);
  expect(w.verified()).toBe('');
  expect(w.lines).toEqual(['Sprig is off in clutch.yaml on main, so the promoter does nothing.']);
});

test('status prints both tips, each verdict and the open bisect', async () => {
  const w = await started();
  const start = w.tip();
  const a = await w.land();
  const b = await w.land();
  w.red(b);
  await Promote.tick(w.context);
  const lines = await Promote.status(w.context);
  expect(lines.slice(0, 2)).toEqual([`main: ${short(b)}`, `verified: ${short(start)}`]);
  expect(lines[2]).toBe(`  ${short(a)} pending Land clutch/change-1 [validate missing]`);
  expect(lines[3]).toBe(`  ${short(b)} red     Land clutch/change-2 [validate failure]`);
  expect(lines[4]).toBe(`Rerun asked: validate at ${short(b)}.`);
});
