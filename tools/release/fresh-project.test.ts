import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { buildBinaries } from '@tools/release/binaries';

/** Public initial installation, compiled adoption, and owner-managed upgrades stay offline. */
const root = path.resolve(import.meta.dir, '../..');

function sh(cmd: string[], cwd: string, env: Record<string, string>) {
  const proc = Bun.spawnSync(cmd, { cwd, env: { ...process.env, ...env }, stdin: 'ignore' });
  return { code: proc.exitCode, out: `${proc.stdout}${proc.stderr}` };
}

test('fresh installation and release adoption preserve project edits until a manual upgrade', async () => {
  const parent = await mkdtemp(path.join(tmpdir(), 'clutch-fresh-'));
  try {
    const [archive] = await buildBinaries(root, path.join(parent, 'dist'), [
      `${process.platform}-${process.arch}`,
    ]);
    if (archive === undefined) {
      throw new Error('The build returned no target archive.');
    }
    const bin = path.join(parent, 'bin');
    await mkdir(bin);
    const upstream = path.join(parent, 'upstream');
    const env = {
      PATH: `${bin}${path.delimiter}${process.env['PATH']}`,
      XDG_CACHE_HOME: path.join(parent, 'cache'),
      GIT_CONFIG_COUNT: '3',
      GIT_CONFIG_KEY_0: `url.${upstream}.insteadOf`,
      GIT_CONFIG_VALUE_0: 'https://github.com/eggdev/clutch.git',
      GIT_CONFIG_KEY_1: 'user.name',
      GIT_CONFIG_VALUE_1: 't',
      GIT_CONFIG_KEY_2: 'user.email',
      GIT_CONFIG_VALUE_2: 't@t',
    };
    sh(['tar', '-xzf', archive, '-C', bin], parent, env);
    expect(sh(['git', 'clone', '--quiet', root, upstream], parent, env).code).toBe(0);

    // A new project with only a package.json and its formatter, which init needs.
    const dir = path.join(parent, 'shop');
    await mkdir(path.join(dir, 'node_modules/.bin'), { recursive: true });
    await writeFile(path.join(dir, 'package.json'), '{"name":"shop","version":"0.1.0"}\n');
    await writeFile(path.join(dir, '.gitignore'), 'node_modules/\n');
    for (const dependency of ['oxfmt', 'effect']) {
      await symlink(
        path.join(root, 'node_modules', dependency),
        path.join(dir, 'node_modules', dependency),
      );
    }
    await symlink('../oxfmt/bin/oxfmt', path.join(dir, 'node_modules/.bin/oxfmt'));
    const git = (...args: string[]) => sh(['git', ...args], dir, env);
    git('init', '--quiet', '--initial-branch=main');
    git('add', '--all');
    git('commit', '--quiet', '--message', 'Start');

    const install = sh(
      [process.execPath, path.join(root, 'apps/cli/src/main.ts'), '--yes'],
      dir,
      env,
    );
    expect(install.code).toBe(0);
    expect(install.out).toContain('survey stage');
    expect(git('branch', '--show-current').out.trim()).toBe('template/install');
    expect(git('status', '--porcelain').out).toBe('');
    expect(await Bun.file(path.join(dir, '.clutch/lineage.json')).exists()).toBe(false);
    const { scripts } = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf-8'));
    expect(Object.keys(scripts)).toEqual(expect.arrayContaining(['pr', 'clutch', 'validate']));

    // Adoption writes project decisions; the initial installer excludes Clutch's own config.
    expect(await Bun.file(path.join(dir, 'clutch.yaml')).exists()).toBe(false);
    const init = sh(['clutch', 'init', '--yes'], dir, env);
    expect(init.code).toBe(0);
    expect(init.out).toContain('Clutch is adopted');
    const config = Bun.YAML.parse(await readFile(path.join(dir, 'clutch.yaml'), 'utf-8')) as {
      template: Record<string, unknown>;
    };
    expect(Object.keys(config.template)).toEqual(['repo']);
    git('add', '--all');
    git('commit', '--quiet', '--message', 'Complete project adoption');

    const launcher = path.join(dir, 'tools/clutch.ts');
    const original = await readFile(launcher, 'utf-8');
    const owned = `${original}\n// Project-owned configuration.\n`;
    await writeFile(launcher, owned);
    git('commit', '--quiet', '--all', '--message', 'Customize project tooling');
    const upstreamLauncher = path.join(upstream, 'tools/clutch.ts');
    const updated = `${await readFile(upstreamLauncher, 'utf-8')}\n// New upstream release.\n`;
    await writeFile(upstreamLauncher, updated);
    expect(
      sh(['git', 'commit', '--quiet', '--all', '--message', 'Upstream change'], upstream, env).code,
    ).toBe(0);
    expect(sh(['git', 'tag', 'v999.0.0'], upstream, env).code).toBe(0);
    expect(sh(['clutch', 'doctor', '--json'], dir, env).code).toBe(0);
    const removed = sh(['clutch', 'sync'], dir, env);
    expect(removed.code).toBe(1);
    expect(removed.out).toContain('Unknown command: sync');
    expect(await readFile(launcher, 'utf-8')).toBe(owned);
    expect(git('status', '--porcelain').out).toBe('');
    // The owner ports the chosen upstream change and retains the project edit explicitly.
    await writeFile(launcher, `${updated}\n// Project-owned configuration.\n`);
    git('commit', '--quiet', '--all', '--message', 'Port selected upstream change');
    expect(await readFile(launcher, 'utf-8')).toContain('// New upstream release.');
    expect(await readFile(launcher, 'utf-8')).toContain('// Project-owned configuration.');

    expect(sh(['bun', 'run', 'pr', '--help'], dir, env)).toMatchObject({ code: 0 });
    git('switch', '--quiet', '--create', 'change');
    await writeFile(path.join(dir, 'notes.md'), 'x\n');
    git('add', '--all');
    git('commit', '--quiet', '--message', 'Notes');
    const risk = sh(['bun', 'run', '--silent', 'clutch', 'risk', '--base', 'main'], dir, env);
    expect(risk).toMatchObject({ code: 0 });
    expect(risk.out).toStartWith('risk/');
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}, 60_000);
