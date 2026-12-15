import { expect, test } from 'bun:test';
import { lstat, readFile, readlink, symlink } from 'node:fs/promises';
import path from 'node:path';

import { writeEntry } from '@/install/write';
import * as ReviewSource from '@/review-source';
import * as GitRepo from '@/testing/git-repo';

const file = (mode: string, text: string) => {
  const content = Buffer.from(text);
  return { mode, content, hash: ReviewSource.fingerprint(mode, content) };
};

test('fresh install preserves executable modes and relative skill links', async () => {
  await using project = await GitRepo.gitRepo({});
  await writeEntry(project.root, 'tools/run', file('100755', '#!/bin/sh\n'));
  const stat = await lstat(path.join(project.root, 'tools/run'));
  expect(stat.mode & 0o777).toBe(0o755);
  await writeEntry(
    project.root,
    '.claude/skills/setup',
    file('120000', '../../.agents/skills/setup'),
  );
  expect(await readlink(path.join(project.root, '.claude/skills/setup'))).toBe(
    '../../.agents/skills/setup',
  );
});

test('fresh install refuses escaping links and symlinked parent directories', async () => {
  await using project = await GitRepo.gitRepo({ 'owned.txt': 'keep' });
  await expect(writeEntry(project.root, 'escape', file('120000', '../outside'))).rejects.toThrow(
    'Review symlink escapes project',
  );
  expect(await Bun.file(path.join(project.root, 'escape')).exists()).toBe(false);
  await symlink(project.parent, path.join(project.root, 'tools'));
  await expect(
    writeEntry(project.root, 'tools/owned.txt', file('100644', 'replace')),
  ).rejects.toThrow('Symlinked parent blocks installation');
  expect(await readFile(path.join(project.root, 'owned.txt'), 'utf-8')).toBe('keep');
  expect(await Bun.file(path.join(project.parent, 'owned.txt')).exists()).toBe(false);
});
