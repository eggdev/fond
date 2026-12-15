import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Screens from '@tools/github/screens';
import type { Camera, Shot } from '@tools/github/screens-capture';
import type { Result, Run } from '@tools/github/stack';

const head = 'a'.repeat(40);
const mergeBase = 'b'.repeat(40);
const evidence = 'e'.repeat(40);

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'screens-'));
  await mkdir(path.join(root, 'features/notes/journeys'), { recursive: true });
  await writeFile(
    path.join(root, 'features/notes/journeys/notes-crud.journey.ts'),
    "steps: [shot('home')]",
  );
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

/** A camera that writes one phone shot of the home screen. */
const camera: Camera = async (dir) => {
  const file = path.join(dir, 'home-mobile-light.png');
  // The smallest whole PNG shape: the evidence ref takes nothing else.
  await writeFile(
    file,
    Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae,
      0x42, 0x60, 0x82,
    ]),
  );
  const shot: Shot = { feature: 'notes', name: 'home', width: 'mobile', scheme: 'light', file };
  return [shot];
};

/** A fake runner that answers by prefix, and keeps each body that it sets. */
function github(answers: [string, Partial<Result>][]) {
  const calls: string[] = [];
  const bodies: string[] = [];
  const run: Run = async (command) => {
    const line = command.join(' ');
    calls.push(line);
    const field = command.find((part) => part.startsWith('body=@'));
    if (field) {
      bodies.push(await readFile(field.slice('body=@'.length), 'utf-8'));
    }
    const answer = answers.find(([prefix]) => line.startsWith(prefix))?.[1] ?? {};
    return { ok: true, out: '', err: '', ...answer };
  };
  return { run, calls, bodies };
}

const pr = (fields: object = {}): [string, Partial<Result>] => [
  'gh pr view 17 --json number,headRefName,headRefOid,baseRefName,body',
  {
    out: JSON.stringify({
      number: 17,
      headRefName: 'cl-027',
      headRefOid: head,
      baseRefName: 'main',
      body: '## Intent\n\nA change.\n\n## Screens\n\n`bun run pr shots` fills this section.\n\n## Risk\n\nLow.\n',
      ...fields,
    }),
  },
];

/** The answers of the checkout of PR 17 at `head`, whose diff is `diff`. */
const checkout = (diff: string): [string, Partial<Result>][] => [
  ['git branch --show-current', { out: 'cl-027\n' }],
  ['git rev-parse HEAD', { out: `${head}\n` }],
  ['git show HEAD:clutch.yaml', { out: 'screens:\n  gate: enforce\n' }],
  ['git diff --name-only origin/main...HEAD', { out: diff }],
  ['git merge-base origin/main HEAD', { out: `${mergeBase}\n` }],
  ['git cat-file -e', { ok: false }],
  ['gh api repos/{owner}/{repo}/git/ref/', { ok: false }],
  ['gh api --method POST repos/{owner}/{repo}/git/commits', { out: `${evidence}\n` }],
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
];

test('pr shots writes the screens of the head into the section, between the other sections', async () => {
  const gh = github([pr(), ...checkout('features/notes/web/notes-screen.ts\n')]);
  expect(await Screens.shots(gh.run, root, '17', camera)).toBe(0);
  expect(gh.calls).toContain('git fetch --quiet origin main');
  const [body = ''] = gh.bodies;
  expect(body).toStartWith('## Intent\n\nA change.\n\n## Screens\n\n');
  expect(body).toContain(`<!-- clutch-screens head=${head} evidence=${evidence} -->`);
  expect(body).toContain('| Phone, light | New screen | ![home phone light after]');
  expect(body).toEndWith('\n\n## Risk\n\nLow.\n');
  expect(body).not.toContain('fills this section');
});

test('pr shots leaves a change that a user cannot see, and fails when the capture fails', async () => {
  const docs = github([pr(), ...checkout('tools/github/pr.ts\n')]);
  expect(await Screens.shots(docs.run, root, '17', camera)).toBe(0);
  expect(docs.bodies).toEqual([]);
  const failed = github([pr(), ...checkout('features/notes/web/notes-screen.ts\n')]);
  expect(await Screens.shots(failed.run, root, '17', Screens.noCamera)).toBe(1);
  expect(failed.bodies).toEqual([]);
});

test('pr shots needs the PR branch at its pushed head', async () => {
  const other = github([pr({ headRefName: 'cl-028' }), ...checkout('')]);
  await expect(Screens.shots(other.run, root, '17', camera)).rejects.toThrow(
    'Switch to cl-028, the branch of #17, to capture its screens.',
  );
  const ahead = github([pr({ headRefOid: 'c'.repeat(40) }), ...checkout('')]);
  await expect(Screens.shots(ahead.run, root, '17', camera)).rejects.toThrow(
    'This checkout is at aaaaaaa, and #17 is at ccccccc.',
  );
  const missing = github([['gh pr view 17', { ok: false, err: 'no pull requests found' }]]);
  await expect(Screens.shots(missing.run, root, '17', camera)).rejects.toThrow(
    'gh cannot read PR 17: no pull requests found',
  );
});

test('pr open writes the screens into the body file, and keeps a body that says none', async () => {
  const file = path.join(root, 'body.md');
  await writeFile(file, '## Intent\n\nA change.\n');
  const gh = github(checkout('features/notes/web/notes-screen.ts\n'));
  const options = { base: 'main', branch: 'cl-027', bodyFile: file, camera };
  await Screens.screensOnOpen(gh.run, root, options);
  expect(await readFile(file, 'utf-8')).toContain(`<!-- clutch-screens head=${head}`);
  const none = '## Screens\n\nScreens: none (only the test names change)\n';
  await writeFile(file, none);
  const kept = github(checkout('features/notes/web/notes-screen.ts\n'));
  await Screens.screensOnOpen(kept.run, root, options);
  expect(await readFile(file, 'utf-8')).toBe(none);
  expect(kept.calls).toEqual([]);
  // A failed capture leaves the body as it was, so the PR still opens.
  await writeFile(file, '## Intent\n');
  await Screens.screensOnOpen(gh.run, root, { ...options, camera: Screens.noCamera });
  expect(await readFile(file, 'utf-8')).toBe('## Intent\n');
});

test('a new body keeps the screens that pr shots wrote, unless it brings its own', async () => {
  const file = path.join(root, 'body.md');
  const live = `## Intent\n\nOld.\n\n## Screens\n\n<!-- clutch-screens head=${head} evidence=${evidence} -->\n![home](https://github.com/acme/shop/raw/${evidence}/x/notes/home-mobile-light.png)\n`;
  const gh = github([['gh pr view 17 --json body --jq .body', { out: live }]]);
  await writeFile(
    file,
    '## Intent\n\nNew.\n\n## Screens\n\n`bun run pr shots` fills this section.\n',
  );
  await Screens.keepScreens(gh.run, '17', file);
  expect(await readFile(file, 'utf-8')).toBe(
    `## Intent\n\nNew.\n\n## Screens\n\n<!-- clutch-screens head=${head} evidence=${evidence} -->\n![home](https://github.com/acme/shop/raw/${evidence}/x/notes/home-mobile-light.png)\n`,
  );
  const own = '## Screens\n\nScreens: none (copy only)\n';
  await writeFile(file, own);
  await Screens.keepScreens(gh.run, '17', file);
  expect(await readFile(file, 'utf-8')).toBe(own);
});
