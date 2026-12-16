import { expect, test } from 'bun:test';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { parse } from 'yaml';

import { addRepository } from '@/add';

test('add creates defaults and private empty files, and existing blocks change nothing', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-add-'));
  try {
    writeFileSync(path.join(dir, 'config.yaml'), '# keep this\nmax_jobs: 2\nrepos: {}\n');
    const output = addRepository('owner/repo', dir, () => 'alice');
    const file = path.join(dir, 'config.yaml');
    const config = parse(readFileSync(file, 'utf-8'));
    expect(config.max_jobs).toBe(2);
    expect(config.repos['owner/repo'].checks).toEqual([]);
    expect(config.repos['owner/repo'].main.push).toBe(false);
    expect(config.repos['owner/repo'].main.checks).toEqual([
      'validate',
      'journeys',
      'secrets',
      'commits',
      'sast',
    ]);
    expect(config.repos['owner/repo'].authors).toEqual(['alice']);
    expect(readFileSync(file, 'utf-8')).toContain('# keep this');
    for (const ext of ['env', 'op-token']) {
      const secret = path.join(dir, 'secrets', `owner__repo.${ext}`);
      expect(statSync(secret).mode & 0o777).toBe(0o600);
      expect(readFileSync(secret, 'utf-8')).toBe('');
      writeFileSync(secret, 'keep');
    }
    const before = readFileSync(file, 'utf-8');
    expect(
      addRepository('owner/repo', dir, () => {
        throw new Error('must not call gh');
      }),
    ).toBe(output);
    expect(readFileSync(file, 'utf-8')).toBe(before);
    expect(readFileSync(path.join(dir, 'secrets/owner__repo.env'), 'utf-8')).toBe('keep');
    expect(() => addRepository('../bad', dir)).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('add preserves preexisting secrets and supports a new config directory', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-new-'));
  try {
    const output = addRepository('a/b', path.join(dir, 'new'), () => 'alice');
    expect(output).toContain('alice');
    const secret = path.join(dir, 'new/secrets/c__d.env');
    writeFileSync(secret, 'existing', { mode: 0o600 });
    addRepository('c/d', path.join(dir, 'new'), () => 'alice');
    expect(readFileSync(secret, 'utf-8')).toBe('existing');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('add command resolves gh login and prints restart instructions without restarting', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-cli-'));
  try {
    mkdirSync(path.join(dir, 'bin'));
    const gh = path.join(dir, 'bin/gh');
    writeFileSync(gh, '#!/bin/sh\nprintf "alice\\n"\n');
    chmodSync(gh, 0o755);
    const child = Bun.spawn(
      [process.execPath, path.join(import.meta.dir, 'main.ts'), 'add', 'owner/repo'],
      {
        env: { ...process.env, PATH: path.join(dir, 'bin'), XDG_CONFIG_HOME: dir },
        stdout: 'pipe',
        stderr: 'pipe',
      },
    );
    const stdout = await new Response(child.stdout).text();
    const stderr = await new Response(child.stderr).text();
    expect({ code: await child.exited, stderr }).toEqual({ code: 0, stderr: '' });
    expect(stdout).toContain('authors:');
    expect(stdout).toContain('alice');
    expect(stdout).toContain('systemctl --user restart local-ci');
    expect(statSync(path.join(dir, 'local-ci/secrets/owner__repo.env')).mode & 0o777).toBe(0o600);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
