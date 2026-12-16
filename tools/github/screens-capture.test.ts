import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as ScreensCapture from '@tools/github/screens-capture';
import type { Camera, Shot } from '@tools/github/screens-capture';
import type { Result, Run } from '@tools/github/stack';
import type { Journey } from '@tools/journeys/journeys';

const head = 'a'.repeat(40);
const mergeBase = 'b'.repeat(40);
const evidence = 'e'.repeat(40);

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'screens-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function put(file: string, text: string | Buffer = '') {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), text);
}

const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const endChunk = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

/** The bytes of a fake PNG: the PNG signature, `text`, then the end chunk. */
const png = (text: string) => Buffer.concat([signature, Buffer.from(text), endChunk]);

const shotsFolder = 'test-results/visual/features/notes/journeys/__screenshots__';

/**
 * A fake runner that reads each `--input` file as GitHub would, and answers
 * by prefix. Calls keep the JSON that each one sent.
 */
function github(answers: [string, Partial<Result>][]) {
  const calls: string[] = [];
  const sent: unknown[] = [];
  const run: Run = async (command) => {
    const line = command.join(' ');
    calls.push(line);
    const input = command.indexOf('--input');
    if (input !== -1) {
      sent.push(JSON.parse(await readFile(command[input + 1] ?? '', 'utf-8')));
    }
    const answer = answers.find(([prefix]) => line.startsWith(prefix))?.[1] ?? {};
    return { ok: true, out: '', err: '', ...answer };
  };
  return { run, calls, sent };
}

test('a local run gives its phone and desktop shots, in screen, width and scheme order', async () => {
  for (const file of [
    'home-desktop-dark.png',
    'home-tablet-light.png',
    'home-mobile-dark.png',
    'home-mobile-light.png',
    'after-delete-mobile-light.png',
    'notes.txt',
  ]) {
    await put(`${shotsFolder}/${file}`, 'png');
  }
  const shots = ScreensCapture.shotsIn(root, ['notes', 'auth']);
  expect(shots.map((shot) => path.basename(shot.file))).toEqual([
    'after-delete-mobile-light.png',
    'home-mobile-light.png',
    'home-mobile-dark.png',
    'home-desktop-dark.png',
  ]);
  expect(shots[0]).toEqual({
    feature: 'notes',
    name: 'after-delete',
    width: 'mobile',
    scheme: 'light',
    file: path.join(root, shotsFolder, 'after-delete-mobile-light.png'),
  });
});

const journey = (feature: string, id: string): Journey => ({
  id,
  feature,
  file: `features/${feature}/journeys/${id}.journey.ts`,
  platform: 'web',
});

test('a feature change runs its own journeys that take a shot, and a shared change runs every feature', async () => {
  await put('features/notes/journeys/notes-crud.journey.ts', "steps: [shot('after-delete')]");
  await put('features/notes/journeys/notes-sync.journey.ts', 'steps: []');
  await put('features/auth/journeys/sign-in.journey.ts', "steps: [snap(page, 'signed-in')]");
  const all = [
    journey('notes', 'notes-crud'),
    journey('notes', 'notes-sync'),
    journey('auth', 'sign-in'),
    { ...journey('auth', 'sign-in'), platform: 'native' as const },
  ];
  expect(ScreensCapture.selectJourneys(root, ['features/notes/web/notes-screen.ts'], all)).toEqual({
    features: ['notes'],
    selected: [journey('notes', 'notes-crud')],
  });
  expect(ScreensCapture.selectJourneys(root, ['packages/design-system/ui/button.ts'], all)).toEqual(
    {
      features: ['notes', 'auth'],
      selected: [journey('notes', 'notes-crud'), journey('auth', 'sign-in')],
    },
  );
});

const shot = (name: string, width: Shot['width'], scheme: Shot['scheme']): Shot => ({
  feature: 'notes',
  name,
  width,
  scheme,
  file: path.join(root, shotsFolder, `${name}-${width}-${scheme}.png`),
});

test('the evidence of a head goes on its branch ref through the Git data API, after the ref’s last commit', async () => {
  const shots = [shot('home', 'mobile', 'light'), shot('home', 'desktop', 'dark')];
  for (const each of shots) {
    await put(path.relative(root, each.file), png(each.width));
  }
  const first = github([
    ['gh api repos/{owner}/{repo}/git/ref/', { ok: false, err: 'HTTP 404: Not Found' }],
    ['gh api --method POST repos/{owner}/{repo}/git/blobs', { out: 'b1ob\n' }],
    ['gh api --method POST repos/{owner}/{repo}/git/trees', { out: 'tr3e\n' }],
    ['gh api --method POST repos/{owner}/{repo}/git/commits', { out: `${evidence}\n` }],
  ]);
  expect(await ScreensCapture.pushEvidence(first.run, { branch: 'cl/notes', head, shots })).toBe(
    evidence,
  );
  expect(first.sent).toEqual([
    { content: png('mobile').toString('base64'), encoding: 'base64' },
    { content: png('desktop').toString('base64'), encoding: 'base64' },
    {
      tree: [
        {
          path: 'aaaaaaaaaaaa/notes/home-mobile-light.png',
          mode: '100644',
          type: 'blob',
          sha: 'b1ob',
        },
        {
          path: 'aaaaaaaaaaaa/notes/home-desktop-dark.png',
          mode: '100644',
          type: 'blob',
          sha: 'b1ob',
        },
      ],
    },
    { message: 'screens of cl/notes at aaaaaaaaaaaa', tree: 'tr3e', parents: [] },
  ]);
  expect(first.calls[0]).toBe(
    'gh api repos/{owner}/{repo}/git/ref/clutch/screens/cl/notes --jq .object.sha',
  );
  expect(first.calls.at(-1)).toBe(
    `gh api --method POST repos/{owner}/{repo}/git/refs -f ref=refs/clutch/screens/cl/notes -f sha=${evidence} --silent`,
  );
  // A later head keeps the earlier commit as its parent, and moves the ref without force.
  const parent = 'f'.repeat(40);
  const later = github([
    ['gh api repos/{owner}/{repo}/git/ref/', { out: `${parent}\n` }],
    ['gh api --method POST repos/{owner}/{repo}/git/commits', { out: `${evidence}\n` }],
  ]);
  await ScreensCapture.pushEvidence(later.run, {
    branch: 'cl/notes',
    head,
    shots: shots.slice(0, 1),
  });
  expect(later.sent.at(-1)).toMatchObject({ parents: [parent] });
  expect(later.calls.at(-1)).toBe(
    `gh api --method PATCH repos/{owner}/{repo}/git/refs/clutch/screens/cl/notes -f sha=${evidence} -F force=false --silent`,
  );
});

test('the evidence ref takes nothing but a whole PNG image', async () => {
  const text = shot('home', 'mobile', 'light');
  // Plain text, and a PNG signature followed by anything but the end chunk.
  for (const bytes of [
    Buffer.from('echo not an image'),
    Buffer.concat([signature, Buffer.from('#!/bin/sh')]),
  ]) {
    await put(path.relative(root, text.file), bytes);
    const gh = github([['gh api repos/{owner}/{repo}/git/ref/', { ok: false }]]);
    await expect(
      ScreensCapture.pushEvidence(gh.run, { branch: 'cl', head, shots: [text] }),
    ).rejects.toThrow('is not a PNG image, so it does not go on the evidence ref.');
    expect(gh.calls.some((call) => call.includes('--method POST'))).toBe(false);
  }
});

test('the section shows each screen before and after, and marks a new one', () => {
  const light = shot('home', 'mobile', 'light');
  const section = ScreensCapture.renderSection({
    repo: 'acme/shop',
    head,
    evidence,
    mergeBase,
    shots: [light, shot('home', 'desktop', 'dark')],
    before: new Set([light]),
    pixels: { mobile: 390, desktop: 1440 },
  });
  expect(section).toBe(
    [
      '## Screens',
      '',
      `<!-- clutch-screens head=${head} evidence=${evidence} -->`,
      '`bun run pr shots` captured the journeys of notes at aaaaaaa. Before is the committed baseline at the merge base bbbbbbb. Phone is 390 px wide, and desktop 1440 px.',
      '',
      '#### notes: home',
      '',
      '| | Before | After |',
      '| --- | --- | --- |',
      `| Phone, light | ![home phone light before](https://github.com/acme/shop/raw/${mergeBase}/features/notes/journeys/__screenshots__/home-mobile-light.png) | ![home phone light after](https://github.com/acme/shop/raw/${evidence}/aaaaaaaaaaaa/notes/home-mobile-light.png) |`,
      `| Desktop, dark | New screen | ![home desktop dark after](https://github.com/acme/shop/raw/${evidence}/aaaaaaaaaaaa/notes/home-desktop-dark.png) |`,
      '',
    ].join('\n'),
  );
});

test('a product with one appearance shows one row for each width', async () => {
  await put(`${shotsFolder}/home-mobile-dark.png`, png('m'));
  await put(`${shotsFolder}/home-desktop-dark.png`, png('d'));
  const shots = ScreensCapture.shotsIn(root, ['notes']);
  expect(shots.map((each) => `${each.width}-${each.scheme}`)).toEqual([
    'mobile-dark',
    'desktop-dark',
  ]);
  const section = ScreensCapture.renderSection({
    repo: 'acme/shop',
    head,
    evidence,
    mergeBase,
    shots,
    before: new Set(shots),
    pixels: { mobile: 390, desktop: 1440 },
  });
  const rows = section.split('\n').filter((line) => /^\| (?:Phone|Desktop),/u.test(line));
  expect(rows.map((row) => row.split(' | ')[0])).toEqual(['| Phone, dark', '| Desktop, dark']);
  expect(section).not.toContain('light');
});

/** The git and gh answers of a capture whose diff is `diff`. */
const repoAnswers = (diff: string): [string, Partial<Result>][] => [
  ['git rev-parse HEAD', { out: `${head}\n` }],
  ['git show HEAD:clutch.yaml', { ok: false, err: 'no such path' }],
  ['git diff --name-only origin/main...HEAD', { out: diff }],
  ['git merge-base origin/main HEAD', { out: `${mergeBase}\n` }],
  [
    `git cat-file -e ${mergeBase}:features/notes/journeys/__screenshots__/home-mobile-light.png`,
    {},
  ],
  ['git cat-file -e', { ok: false }],
  ['gh api repos/{owner}/{repo}/git/ref/', { ok: false }],
  ['gh api --method POST repos/{owner}/{repo}/git/commits', { out: `${evidence}\n` }],
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
];

/** A camera that must not run, and one whose journey fails. */
const unused: Camera = () => Promise.reject(new Error('the camera must not run'));
const failing: Camera = () => Promise.resolve('The journey notes-crud failed.');

test('a capture skips a change that a user cannot see, and fails when no journey shows it', async () => {
  const camera = unused;
  const docs = github(repoAnswers('tools/github/pr.ts\ndocs/a.md\n'));
  expect(
    await ScreensCapture.captureScreens(docs.run, root, { base: 'main', branch: 'cl', camera }),
  ).toEqual({
    skipped: 'No changed file is user-visible, so the PR needs no screens.',
  });
  const off = github([
    ['git show HEAD:clutch.yaml', { out: 'screens:\n  gate: off\n' }],
    ...repoAnswers('features/notes/web/notes-screen.ts\n'),
  ]);
  expect(
    await ScreensCapture.captureScreens(off.run, root, { base: 'main', branch: 'cl', camera }),
  ).toEqual({
    skipped: 'screens.gate in clutch.yaml is off, so the PR needs no screens.',
  });
  // A native screen: the web journeys cannot show it.
  const native = github(
    repoAnswers('features/notes/native/notes-screen.tsx\napps/native/src/app.ts\n'),
  );
  const nativeOnly = await ScreensCapture.captureScreens(native.run, root, {
    base: 'main',
    branch: 'cl',
    camera,
  });
  expect(nativeOnly).toEqual({
    failed: [
      'The change touches only native screens (features/notes/native/notes-screen.tsx, apps/native/src/app.ts), and `pr shots` runs web journeys, which cannot show them. Show them from a device instead:',
      '1. Lease an iOS or Android device from the device pool, as the verify skill says (.agents/skills/verify/SKILL.md).',
      '2. Run the native journey of each touched screen with `mise exec -- bun run journey --native <ios|android>`. Each `shot` step saves `<name>.png` in `test-results/journeys/native/runs/<time>-<platform>/<journey>/`.',
      '3. Drag those PNGs into the ## Screens section of the PR body, and add the line `Screens: none (native only: <journey> on <device>, shots above)`.',
      'A change that a user cannot see writes `Screens: none (<reason>)` in the ## Screens section instead.',
    ].join('\n'),
  });
  await put('features/auth/journeys/sign-in.journey.ts', 'steps: []');
  const auth = github(repoAnswers('features/auth/web/auth-screens.ts\n'));
  expect(
    await ScreensCapture.captureScreens(auth.run, root, { base: 'main', branch: 'cl', camera }),
  ).toEqual({
    failed:
      "No web journey of auth takes a shot. Add `shot('<screen>')` to the journey at each screen that the change touches, or write `Screens: none (<reason>)` in the ## Screens section.",
  });
  await put('features/notes/journeys/notes-crud.journey.ts', "steps: [shot('home')]");
  const notes = github(repoAnswers('features/notes/web/notes-screen.ts\n'));
  expect(
    await ScreensCapture.captureScreens(notes.run, root, {
      base: 'main',
      branch: 'cl',
      camera: failing,
    }),
  ).toEqual({ failed: 'The journey notes-crud failed.' });
});

test('a named native host asks for device evidence, and incomplete web shots stay local', async () => {
  const native = github(repoAnswers('apps/market-native/src/main.ts\n'));
  expect(
    await ScreensCapture.captureScreens(native.run, root, {
      base: 'main',
      branch: 'cl',
      camera: unused,
    }),
  ).toMatchObject({ failed: expect.stringContaining('only native screens') });
  await put('features/notes/journeys/notes-crud.journey.ts', "steps: [shot('home')]");
  const web = github(repoAnswers('apps/market-web/src/main.ts\n'));
  expect(
    await ScreensCapture.captureScreens(web.run, root, {
      base: 'main',
      branch: 'cl',
      camera: () => Promise.resolve([shot('home', 'mobile', 'dark')]),
    }),
  ).toMatchObject({ failed: expect.stringContaining('home-desktop-dark.png') });
  expect(web.calls.some((call) => call.includes('--method POST'))).toBe(false);
});

test('a capture of a visible change runs the journeys, pushes the evidence and gives the section', async () => {
  await put('features/notes/journeys/notes-crud.journey.ts', "steps: [shot('home')]");
  const shots = [
    shot('home', 'mobile', 'light'),
    shot('home', 'mobile', 'dark'),
    shot('home', 'desktop', 'light'),
    shot('home', 'desktop', 'dark'),
  ];
  for (const each of shots) {
    await put(path.relative(root, each.file), png('light'));
  }
  const ran: string[] = [];
  const camera: Camera = (_root, selected) => {
    ran.push(...selected.map((each) => each.id));
    return Promise.resolve(shots);
  };
  const gh = github(repoAnswers('features/notes/web/notes-screen.ts\n'));
  const captured = await ScreensCapture.captureScreens(gh.run, root, {
    base: 'main',
    branch: 'cl',
    camera,
  });
  expect(ran).toEqual(['notes-crud']);
  if (!('section' in captured)) {
    throw new Error(`expected a section, got ${JSON.stringify(captured)}`);
  }
  expect(captured.section).toContain(`<!-- clutch-screens head=${head} evidence=${evidence} -->`);
  expect(captured.section).toContain('Phone is 390 px wide, and desktop 1440 px.');
  expect(captured.section).toContain(
    `/raw/${mergeBase}/features/notes/journeys/__screenshots__/home-mobile-light.png`,
  );
  // Only the light shot has a baseline at the merge base.
  expect(captured.section).toContain('| Phone, dark | New screen |');
  expect(gh.calls).toContain(
    `gh api --method POST repos/{owner}/{repo}/git/refs -f ref=refs/clutch/screens/cl -f sha=${evidence} --silent`,
  );
});
