import { expect, test } from 'bun:test';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import * as Requests from '@/requests';

const git = async (...args: string[]) => {
  const run = Bun.spawn(['git', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const text = await new Response(run.stdout).text();
  expect(await run.exited).toBe(0);
  return text.trim();
};

test('a test request needs a repository, a full commit id and plain job names', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-request-'));
  const sha = 'ab'.repeat(20);
  try {
    expect(
      await Requests.writeTestRequest(dir, 'eggdev/clutch', sha.toUpperCase(), ['validate']),
    ).toBe(sha);
    const [name = ''] = await readdir(path.join(dir, 'test'));
    expect(name.startsWith('.')).toBe(false);
    expect(await readFile(path.join(dir, 'test', name), 'utf-8')).toBe(
      `eggdev/clutch ${sha} validate`,
    );
    await expect(Requests.writeTestRequest(dir, 'eggdev/clutch', 'abc123', [])).rejects.toThrow(
      'not a full commit id',
    );
    await expect(Requests.writeTestRequest(dir, 'clutch', sha, [])).rejects.toThrow(
      '<owner>/<repo>',
    );
    await expect(Requests.writeTestRequest(dir, 'eggdev/clutch', sha, ['a b'])).rejects.toThrow(
      'not a job name',
    );
    expect(await readdir(path.join(dir, 'test'))).toHaveLength(1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('only a commit in the default branch history is an ancestor of it', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-ancestor-'));
  try {
    const origin = path.join(dir, 'origin');
    const mirror = path.join(dir, 'mirror.git');
    const commit = (message: string) =>
      git(
        '-C',
        origin,
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        'commit',
        '--allow-empty',
        '-qm',
        message,
      );
    await git('init', '--quiet', '--initial-branch=trunk', origin);
    await commit('first');
    const first = await git('-C', origin, 'rev-parse', 'HEAD');
    await git('-C', origin, 'checkout', '--quiet', '-b', 'side');
    await commit('side');
    const side = await git('-C', origin, 'rev-parse', 'HEAD');
    await git('-C', origin, 'checkout', '--quiet', 'trunk');
    await commit('second');
    const second = await git('-C', origin, 'rev-parse', 'HEAD');
    await git('clone', '--mirror', '--quiet', origin, mirror);
    expect(await Requests.isAncestor('eggdev/clutch', first, 'trunk', mirror)).toBe(true);
    expect(await Requests.isAncestor('eggdev/clutch', second, 'trunk', mirror)).toBe(true);
    expect(await Requests.isAncestor('eggdev/clutch', side, 'trunk', mirror)).toBe(false);
    expect(await Requests.isAncestor('eggdev/clutch', 'f'.repeat(40), 'trunk', mirror)).toBe(false);
    expect(await Requests.isAncestor('eggdev/clutch', first, 'missing', mirror)).toBe(false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
