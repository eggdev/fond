import { expect, test } from 'bun:test';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as Config from '@/config';
import * as Git from '@/git';
import { fakeBin } from '@/testing/fake-bin';
import * as GitRepo from '@/testing/git-repo';

/**
 * The tests that start the CLI in several processes. On a loaded 4-core
 * runner, such as a GitHub-hosted one during a full validate, one passes bun's
 * 5 s default.
 */
const spawnBudget = 30_000;

const main = path.join(import.meta.dir, 'main.ts');

test(
  'installation hands off to any interface without launching even a saved agent, and resumes each stage',
  async () => {
    await using project = await GitRepo.gitRepo({ 'package.json': '{"name":"shop"}' });
    await using bin = await fakeBin(['claude', 'codex'], { exitCode: 99 });
    const env = {
      ...process.env,
      FORCE_COLOR: undefined,
      PATH: `${bin.dir}${path.delimiter}${process.env['PATH']}`,
      XDG_CONFIG_HOME: path.join(project.parent, 'config'),
    };
    await Config.saveConfig(env, { agent: 'claude' });
    const run = async () => {
      const proc = Bun.spawn([process.execPath, main, '--yes'], {
        cwd: project.root,
        env,
        stdin: 'ignore',
        stdout: 'pipe',
        stderr: 'pipe',
      });
      const [stdout, stderr, code] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ]);
      expect({ code, stderr }).toEqual({ code: 0, stderr: '' });
      return stdout;
    };

    const output = await run();
    expect(output).toContain(project.root);
    expect(output).toContain('survey stage');
    expect(
      await Bun.file(path.join(project.root, '.agents/skills/kickoff/SKILL.md')).exists(),
    ).toBe(true);
    expect(await Git.gitOrThrow(project.root, 'status', '--porcelain')).toBe('');
    expect(await Bun.file(path.join(project.root, '.clutch/lineage.json')).exists()).toBe(false);
    expect(await Git.gitOrThrow(project.root, 'branch', '--show-current')).toBe('template/install');

    const file = path.join(project.root, '.template-install/manifest.json');
    const manifest = JSON.parse(await readFile(file, 'utf-8'));
    for (const stage of ['interview', 'migrate']) {
      await writeFile(file, JSON.stringify({ ...manifest, stage }));
      await Git.gitOrThrow(
        project.root,
        'commit',
        '--quiet',
        '--all',
        '--message',
        `Stage ${stage}`,
      );
      expect(await run()).toContain(`${stage} stage`);
      expect(JSON.parse(await readFile(file, 'utf-8')).stage).toBe(stage);
    }
    await Git.gitOrThrow(project.root, 'rm', '--quiet', '-r', '.template-install');
    await Git.gitOrThrow(
      project.root,
      'commit',
      '--quiet',
      '--message',
      'Migrate: remove the install folder',
    );
    expect(await run()).toContain('Kickoff is done');
    expect(await bin.calls()).toEqual([]);
  },
  spawnBudget,
);

test(
  'the removed project sync command fails without changing the project',
  async () => {
    await using project = await GitRepo.gitRepo({ 'package.json': '{"name":"shop"}' });
    const proc = Bun.spawn([process.execPath, main, 'sync', '--check'], {
      cwd: project.root,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    expect(code).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Unknown command: sync');
    expect(stderr).not.toContain('clutch sync');
    expect(await Git.gitOrThrow(project.root, 'status', '--porcelain')).toBe('');
  },
  spawnBudget,
);
