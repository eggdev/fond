import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as GitRepo from '@/testing/git-repo';
import * as Install from '@/testing/install';

test('a kept managed file stays without creating update lineage', async () => {
  await using template = await GitRepo.gitRepo({
    'clutch.files.yaml': Install.copyList,
    'AGENTS.md': '#\n',
    'tools/check.ts': 'clutch\n',
  });
  await using project = await GitRepo.gitRepo(
    { 'package.json': '{}', 'tools/check.ts': 'ours\n' },
    { name: 'shop' },
  );
  await Install.install(project.root, template.root, { keep: ['tools/check.ts'] });
  expect(await readFile(path.join(project.root, 'tools/check.ts'), 'utf-8')).toBe('ours\n');
  expect(await Bun.file(path.join(project.root, '.clutch/lineage.json')).exists()).toBe(false);
});

test('a merged seed file holds both copies between conflict markers, and the manifest lists it', async () => {
  await using template = await GitRepo.gitRepo({
    'clutch.files.yaml': Install.copyList,
    'AGENTS.md': '# Clutch\n',
    'tools/check.ts': 'x\n',
  });
  await using project = await GitRepo.gitRepo(
    { 'package.json': '{}', 'AGENTS.md': '# Shop' },
    { name: 'shop' },
  );
  const { manifest } = await Install.install(project.root, template.root, { merge: ['AGENTS.md'] });
  expect(await readFile(path.join(project.root, 'AGENTS.md'), 'utf-8')).toBe(
    '<<<<<<< project\n# Shop\n=======\n# Clutch\n>>>>>>> clutch\n',
  );
  expect(manifest).toMatchObject({ markers: ['AGENTS.md'] });
});

test('an answer for a file that needs no decision is refused', async () => {
  await using template = await GitRepo.gitRepo({
    'clutch.files.yaml': Install.copyList,
    'AGENTS.md': '#\n',
    'tools/check.ts': 'x\n',
  });
  await using project = await GitRepo.gitRepo({ 'package.json': '{}' }, { name: 'shop' });
  await expect(
    Install.install(project.root, template.root, { keep: ['README.md'] }),
  ).rejects.toThrow('README.md needs no decision.');
});
