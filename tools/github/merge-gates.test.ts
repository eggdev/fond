import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as FakeRun from '@tools/github/fake-run';
import * as MergeFake from '@tools/github/merge-fake';
import * as Pr from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

/**
 * The gates that `pr merge` names on their own: the screens and the direction
 * of a change that a user can see.
 */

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

/** The files of PR 17: one that a user sees, under a feature's web folder. */
const visibleFiles: [string, Partial<Result>] = [
  'gh api --paginate repos/{owner}/{repo}/pulls/17/files',
  { out: JSON.stringify({ filename: 'features/notes/web/notes-screen.ts', patch: '+a' }) },
];

const shotUrl = (sha: string) =>
  `https://github.com/acme/shop/raw/${sha}/${MergeFake.headSha.slice(0, 12)}/notes/home-mobile-light.png`;

test('merge refuses a user-visible change whose body shows no screens of its head, even on the owner word', async () => {
  const evidence = 'e'.repeat(40);
  const stale = 'b'.repeat(40);
  for (const body of [
    '## Intent\n\nA change.\n\n## Screens\n\n`bun run pr shots` fills this section.\n',
    `## Screens\n\n<!-- clutch-screens head=${stale} evidence=${evidence} -->\n![home](${shotUrl(evidence)})\n`,
  ]) {
    const gh = MergeFake.mergingWithFinding(
      [],
      [visibleFiles, MergeFake.openPr('17', MergeFake.headSha, { body })],
    );
    await expect(
      Pr.runPr(
        ['merge', '17', '--owner'],
        gh.run,
        FakeRun.noWrite,
        FakeRun.fakeClock(),
        FakeRun.fakeShip().after,
      ),
    ).rejects.toThrow(
      '#17 changes files that a user can see (features/notes/web/notes-screen.ts), and',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge takes a user-visible change with screens of its head, or a reason it shows nothing', async () => {
  const evidence = 'e'.repeat(40);
  for (const body of [
    `## Intent\n\nroutine: a copy fix\n\n## Screens\n\n<!-- clutch-screens head=${MergeFake.headSha} evidence=${evidence} -->\n| Phone, light | New screen | ![home](${shotUrl(evidence)}) |\n`,
    '## Screens\n\nScreens: none (the rename keeps every label)\n',
  ]) {
    const gh = MergeFake.mergingWithFinding(
      [],
      [visibleFiles, MergeFake.openPr('17', MergeFake.headSha, { body })],
    );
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
  }
});

test('merge refuses a user-visible change whose Intent names no direction, even on the owner word', async () => {
  const evidence = 'e'.repeat(40);
  const body = `## Intent\n\nA new screen.\n\n## Screens\n\n<!-- clutch-screens head=${MergeFake.headSha} evidence=${evidence} -->\n![home](${shotUrl(evidence)})\n`;
  const gh = MergeFake.mergingWithFinding(
    [],
    [visibleFiles, MergeFake.openPr('17', MergeFake.headSha, { body })],
  );
  await expect(
    Pr.runPr(
      ['merge', '17', '--owner'],
      gh.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).rejects.toThrow('and its ## Intent section names no direction.');
  expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});
