import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { parse } from 'yaml';

import { doctorCommand } from '@/doctor-command';
import * as Git from '@/git';
import { initCommand } from '@/init-command';
import * as GitRepo from '@/testing/git-repo';

const editorconfig = 'root = true\n';

/**
 * A Clutch checkout with one release tag, so init does not depend on the tags
 * of the clone that runs the test. A shallow clone or a fork has none.
 */
async function template() {
  const clutch = await GitRepo.gitRepo(
    {
      'clutch.files.yaml': [
        'version: 1',
        'files:',
        '  - path: .editorconfig',
        '    rule: managed',
        '  - path: .oxfmtrc.json',
        '    rule: managed',
        '  - path: .clutch/risk.yaml',
        '    rule: seed',
        '  - path: .changeset/README.md',
        '    rule: seed',
        '',
      ].join('\n'),
      '.editorconfig': editorconfig,
      '.oxfmtrc.json': '{}\n',
      '.clutch/risk.yaml': 'tiers: []\n',
      '.changeset/README.md': '# Changesets\n',
    },
    { name: 'clutch' },
  );
  await Git.gitOrThrow(clutch.root, 'tag', 'v0.1.0');
  return clutch;
}

/** Runs `fn` with console.log captured. */
async function quiet<T>(fn: () => Promise<T>) {
  const { log } = console;
  console.log = () => {};
  try {
    return await fn();
  } finally {
    console.log = log;
  }
}

test('init writes clutch.yaml, the tracker and the baseline, and doctor --check then passes', async () => {
  await using repo = await GitRepo.gitRepo({ 'AGENTS.md': '# Agents\n', 'package.json': '{}' });
  await using clutch = await template();
  expect(await quiet(() => initCommand(['--yes'], repo.root, clutch.root))).toBe(0);
  const config = parse(await readFile(path.join(repo.root, 'clutch.yaml'), 'utf-8'));
  expect(config).toMatchObject({
    schemaVersion: 1,
    template: { repo: expect.any(String) },
  });
  expect(config.template).not.toHaveProperty('commit');
  expect(config.capabilities.root_agents_md).toBe('adopted');
  expect(config.capabilities.codeql_sast).toEqual({
    status: 'waived',
    reason: 'Decide during adoption.',
  });
  for (const file of ['.clutch/README.md', '.clutch/TRACKER.md', '.clutch/doctor-baseline.json']) {
    expect(await Bun.file(path.join(repo.root, file)).exists()).toBe(true);
  }
  expect(await Bun.file(path.join(repo.root, '.clutch/lineage.json')).exists()).toBe(false);
  expect(await quiet(() => doctorCommand(['--check'], repo.root))).toBe(0);
});

test('init refuses a repository that already has clutch.yaml', async () => {
  await using repo = await GitRepo.gitRepo({ 'clutch.yaml': 'schemaVersion: 1\n' });
  const errors: string[] = [];
  const { error } = console;
  console.error = (line: string) => errors.push(line);
  try {
    expect(await initCommand(['--yes'], repo.root, '/nonexistent-clutch-checkout')).toBe(1);
  } finally {
    console.error = error;
  }
  expect(errors).toEqual([`${repo.root} already has clutch.yaml. Use clutch doctor instead.`]);
});

test.each(['--mode', '--adopt'])('init rejects the retired %s option', async (flag) => {
  await using repo = await GitRepo.gitRepo({ 'package.json': '{}' });
  await using clutch = await template();
  const { error } = console;
  console.error = () => {};
  try {
    expect(await initCommand(['--yes', flag], repo.root, clutch.root)).toBe(1);
  } finally {
    console.error = error;
  }
  expect(await Bun.file(path.join(repo.root, 'clutch.yaml')).exists()).toBe(false);
});
