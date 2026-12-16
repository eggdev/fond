import { expect, test } from 'bun:test';
import path from 'node:path';

import * as ClutchCheckout from '@/clutch-checkout';
import * as Git from '@/git';
import * as Release from '@/release';
import * as GitRepo from '@/testing/git-repo';

test('the cache folder follows XDG_CACHE_HOME', () => {
  expect(ClutchCheckout.cacheFolder({ XDG_CACHE_HOME: '/c' })).toBe('/c/clutch');
  expect(ClutchCheckout.cacheFolder({ HOME: '/h' })).toEndWith('/.cache/clutch');
});

test('a cached clone starts bare, and each run fetches the new releases', async () => {
  await using upstream = await GitRepo.gitRepo({ 'clutch.files.yaml': 'version: 1\nfiles: []\n' });
  await Git.gitOrThrow(upstream.root, 'tag', 'v0.1.0');
  const folder = path.join(upstream.parent, 'cache', 'eggdev__clutch.git');

  expect(await ClutchCheckout.cachedClone(upstream.root, folder)).toBe(folder);
  expect(await Git.gitOrThrow(folder, 'rev-parse', '--is-bare-repository')).toBe('true');
  expect(await Release.latestRelease(folder)).toBe('v0.1.0');

  await Git.gitOrThrow(upstream.root, 'commit', '--quiet', '--allow-empty', '--message', 'Next');
  await Git.gitOrThrow(upstream.root, 'tag', 'v0.2.0');
  await ClutchCheckout.cachedClone(upstream.root, folder);
  expect(await Release.latestRelease(folder)).toBe('v0.2.0');
  expect(await Git.gitOrThrow(folder, 'rev-parse', 'v0.2.0^{commit}')).toBe(
    await Git.gitOrThrow(upstream.root, 'rev-parse', 'HEAD'),
  );
});
