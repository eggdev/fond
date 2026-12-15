import { expect, test } from 'bun:test';
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { buildBinaries } from '@tools/release/binaries';

const root = path.resolve(import.meta.dir, '../..');

const issue = `---
id: CL-001
title: 'Ship the shop'
phase: P0
status: todo
depends_on: []
pr: ''
owner: agent
---

# CL-001: Ship the shop
`;

function run(cmd: string[], cwd: string, PATH: string, env: Record<string, string> = {}) {
  const proc = Bun.spawnSync(cmd, { cwd, env: { ...process.env, ...env, PATH } });
  return { code: proc.exitCode, out: `${proc.stdout}${proc.stderr}` };
}

const git = (cwd: string, ...args: string[]) =>
  run(
    ['git', '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
    cwd,
    process.env['PATH'] ?? '',
  );

/** A project from Clutch: the tracker, the launcher and its own formatter, but no `apps/cli/`. */
async function project(parent: string) {
  const dir = path.join(parent, 'shop');
  await mkdir(path.join(dir, '.clutch/issues'), { recursive: true });
  await mkdir(path.join(dir, 'tools'));
  await mkdir(path.join(dir, 'node_modules/.bin'), { recursive: true });
  await writeFile(path.join(dir, '.clutch/issues/CL-001.md'), issue);
  await writeFile(
    path.join(dir, 'clutch.yaml'),
    'schemaVersion: 1\nproject: shop\ntemplate:\n  repo: eggdev/clutch\ncapabilities: {}\n',
  );
  await writeFile(path.join(dir, '.gitignore'), 'node_modules/\n');
  await copyFile(path.join(root, 'tools/clutch.ts'), path.join(dir, 'tools/clutch.ts'));
  await copyFile(path.join(root, '.oxfmtrc.json'), path.join(dir, '.oxfmtrc.json'));
  await symlink(path.join(root, 'node_modules/oxfmt'), path.join(dir, 'node_modules/oxfmt'));
  await symlink('../oxfmt/bin/oxfmt', path.join(dir, 'node_modules/.bin/oxfmt'));
  git(dir, 'init', '--quiet', '--initial-branch=main');
  git(dir, 'add', '--all');
  git(dir, 'commit', '--quiet', '--message', 'Start');
  return dir;
}

test('a project runs the clutch commands through the launcher and the release binary', async () => {
  const parent = await mkdtemp(path.join(tmpdir(), 'clutch-binary-'));
  try {
    const [archive] = await buildBinaries(root, path.join(parent, 'dist'), [
      `${process.platform}-${process.arch}`,
    ]);
    if (archive === undefined) {
      throw new Error('The build returned no target archive.');
    }
    const bin = path.join(parent, 'bin');
    await mkdir(bin);
    expect(run(['tar', '-xzf', archive, '-C', bin], parent, process.env['PATH'] ?? '').code).toBe(
      0,
    );
    const dir = await project(parent);
    const PATH = `${bin}${path.delimiter}${process.env['PATH']}`;
    const clutch = (...args: string[]) =>
      run([process.execPath, 'tools/clutch.ts', ...args], dir, PATH);

    const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf-8'));
    expect(clutch('--version')).toEqual({ code: 0, out: `${version}\n` });

    expect(clutch('issues', 'set', 'CL-001', 'in_progress')).toMatchObject({ code: 0 });
    expect(await readFile(path.join(dir, '.clutch/issues/CL-001.md'), 'utf-8')).toContain(
      'in_progress',
    );
    // The release writes the tracker on main. Locally, --write renders it.
    expect(clutch('issues', '--write')).toMatchObject({ code: 0 });
    expect(await readFile(path.join(dir, '.clutch/TRACKER.md'), 'utf-8')).toContain('in_progress');
    expect(clutch('issues', '--check')).toEqual({ code: 0, out: '' });
    expect(clutch('issues', 'next').out).toBe('No unblocked issue.\n');
    const created = clutch('issues', 'new', '--phase', 'P0', '--title', 'Add the cart');
    expect(created).toEqual({
      code: 0,
      out: 'CL-002  .clutch/issues/CL-002.md\n',
    });
    expect(await readFile(path.join(dir, '.clutch/issues/CL-002.md'), 'utf-8')).toContain(
      "title: 'Add the cart'\nphase: P0\nstatus: todo",
    );
    expect(clutch('issues', '--check')).toEqual({ code: 0, out: '' });
    git(dir, 'add', '--all');
    git(dir, 'commit', '--quiet', '--message', 'File CL-002');

    const removed = clutch('sync', '--check');
    expect(removed.code).toBe(1);
    expect(removed.out).toContain('Unknown command: sync');
    expect(git(dir, 'status', '--porcelain').out).toBe('');

    const doctor = clutch('doctor', '--json');
    expect(doctor.code).toBe(0);
    expect(JSON.parse(doctor.out)).not.toHaveProperty('templateRelease');
    // The binary reports each capability of the registry that it carries.
    const registry = Bun.YAML.parse(
      await readFile(path.join(root, 'docs/contributing/capabilities/registry.yaml'), 'utf-8'),
    ) as { capabilities: unknown[] };
    expect(JSON.parse(doctor.out).results).toHaveLength(registry.capabilities.length);

    const install = clutch('install', '--yes');
    expect(install.code).toBe(1);
    expect(install.out).toContain('clutch install runs from a Clutch clone.');

    const bare = run(
      [process.execPath, 'tools/clutch.ts', 'issues'],
      dir,
      path.dirname(process.execPath),
    );
    expect(bare.code).toBe(1);
    expect(bare.out).toContain('The clutch binary is not installed.');
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}, 30_000);
