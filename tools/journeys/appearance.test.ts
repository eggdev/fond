import { afterEach, expect, test } from 'bun:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Appearance from '@tools/journeys/appearance';

const roots: string[] = [];

async function project(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), 'appearance-'));
  roots.push(root);
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

test('a theme with a dark palette of its own has both modes', () => {
  expect(Appearance.themeModes(':root { --bg: #ffffff; }\n.dark { --bg: #000000; }')).toEqual([
    'light',
    'dark',
  ]);
  expect(Appearance.themeModes(':root { --bg: #fff; }\n:root.dark, .dark { --bg: #000; }')).toEqual(
    ['light', 'dark'],
  );
  expect(
    Appearance.themeModes(
      ':root { --bg: #fff; }\n@media (prefers-color-scheme: dark) { :root { --bg: #000; } }',
    ),
  ).toEqual(['light', 'dark']);
});

test('a theme with one palette has the one mode its background reads as', () => {
  expect(Appearance.themeModes(':root { --bg: #08090a; }')).toEqual(['dark']);
  expect(Appearance.themeModes(':root { --bg: #fafafa; }')).toEqual(['light']);
  expect(Appearance.themeModes(':root { --bg: oklch(0.18 0.01 270); }')).toEqual(['dark']);
  expect(Appearance.themeModes(':root { --bg: oklch(97% 0 0); }')).toEqual(['light']);
  // A background in another notation, or none, reads as light.
  expect(Appearance.themeModes(':root { --bg: var(--paper); }')).toEqual(['light']);
  expect(Appearance.themeModes('')).toEqual(['light']);
});

test('a comment or a dark-named class is not a dark palette', () => {
  const css = ':root { --bg: #08090a; }\n/* .dark { --bg: #fff; } */\n.darker { color: red; }';
  expect(Appearance.themeModes(css)).toEqual(['dark']);
});

test('screens.modes in clutch.yaml names the modes, in a stable order', () => {
  expect(Appearance.configuredModes('screens:\n  gate: enforce\n')).toBeUndefined();
  expect(Appearance.configuredModes('')).toBeUndefined();
  expect(Appearance.configuredModes('screens:\n  modes: [dark, light]\n')).toEqual([
    'light',
    'dark',
  ]);
  expect(Appearance.configuredModes('screens:\n  modes: [light]\n')).toEqual(['light']);
  for (const bad of ['[]', '[dim]', '[dark, dark]', 'dark']) {
    expect(() => Appearance.configuredModes(`screens:\n  modes: ${bad}\n`)).toThrow(
      'List light, dark or both, once each.',
    );
  }
});

test('a project takes screens.modes first, then its theme, then both', async () => {
  const dark = ':root { --bg: #08090a; }';
  expect(
    Appearance.appearanceModes(
      await project({
        'clutch.yaml': 'screens:\n  modes: [light, dark]\n',
        [Appearance.themeFile]: dark,
      }),
    ),
  ).toEqual(['light', 'dark']);
  expect(
    Appearance.appearanceModes(
      await project({ 'clutch.yaml': 'project: x\n', [Appearance.themeFile]: dark }),
    ),
  ).toEqual(['dark']);
  expect(Appearance.appearanceModes(await project({}))).toEqual(['light', 'dark']);
});

test("Fond's theme defines both light and dark appearance modes", () => {
  expect(Appearance.appearanceModes(path.resolve(import.meta.dirname, '../..'))).toEqual([
    'light',
    'dark',
  ]);
});
