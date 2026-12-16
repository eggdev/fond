import { expect, test } from 'bun:test';

import * as Git from '@/git';
import * as Release from '@/release';
import * as GitRepo from '@/testing/git-repo';

test('the newest release compares versions as numbers and skips other tags', () => {
  expect(Release.newestRelease(['v0.9.0', 'v0.10.0', 'v0.10.0-rc.1', 'v1', 'latest', ''])).toBe(
    'v0.10.0',
  );
  expect(Release.newestRelease(['v2.0.0', 'v10.0.0'])).toBe('v10.0.0');
  expect(Release.newestRelease([])).toBeNull();
});

test('the latest release is the newest local tag, and a commit knows its release', async () => {
  await using template = await GitRepo.gitRepo({ 'a.txt': 'a' });
  await expect(Release.latestRelease(template.root)).rejects.toThrow('has no Clutch release tag');
  const first = await Git.gitOrThrow(template.root, 'rev-parse', 'HEAD');
  await Git.gitOrThrow(template.root, 'tag', 'v0.9.0');
  await Git.gitOrThrow(template.root, 'commit', '--quiet', '--allow-empty', '--message', 'next');
  await Git.gitOrThrow(template.root, 'tag', 'v0.10.0');
  expect(await Release.latestRelease(template.root)).toBe('v0.10.0');
  expect(await Release.releaseAt(template.root, first)).toBe('v0.9.0');
  await Git.gitOrThrow(
    template.root,
    'commit',
    '--quiet',
    '--allow-empty',
    '--message',
    'unreleased',
  );
  expect(await Release.releaseAt(template.root, 'HEAD')).toBeNull();
});
