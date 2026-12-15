import { expect, test } from 'bun:test';
import { chmodSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

import * as DevRun from '@tools/dev-run';
import { inRepo } from '@tools/testing/in-repo';

const launcher = path.join(import.meta.dirname, 'dev.ts');
const manifest = (name: string, dev = false) =>
  JSON.stringify({
    name,
    nx: { targets: dev ? { dev: { options: { command: 'fixture' } } } : {} },
  });
const proxy = `#!${process.execPath}
import { unlinkSync } from 'node:fs';
const cwd = new URL('../../', import.meta.url);
const ports = await Bun.file(new URL('ports.json', cwd)).json();
const [mode, key] = process.argv.slice(2);
const local = (name) => 'http://' + name + '.localhost:' + ports[name];
if (mode === 'get') console.log(local(key));
if (mode === 'list') {
  for (const name of Object.keys(ports)) {
    const file = Bun.file(new URL('share-' + name, cwd));
    if (!await file.exists()) continue;
    console.log('  ' + local(name) + '  ->  localhost:' + ports[name]);
    console.log('    tailscale: ' + await file.text());
  }
}
if (mode === 'run') {
  const name = process.argv[process.argv.indexOf('--name') + 1];
  const file = new URL('share-' + name, cwd);
  if (process.env.FAKE_CRASH === '1') {
    console.error('Error: listen EADDRINUSE');
    process.exit(1);
  }
  if (process.env.PORTLESS_TAILSCALE === '1') {
    if (process.env.FAKE_SERVE_REFUSAL === '1') {
      console.error('Error: serve config denied');
      process.exit(1);
    }
    await Bun.write(file, 'https://' + process.env.DEV_TAILNET_HOST + ':' + ports[name]);
  }
  const server = Bun.serve({
    port: ports[name],
    fetch: () => new Response('ok', { headers: { 'x-portless': '1' } }),
  });
  const stop = () => {
    if (process.env.PORTLESS_TAILSCALE === '1') unlinkSync(file);
    server.stop(true);
    process.exit(0);
  };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
`;
const tailscale = `#!${process.execPath}
console.log(JSON.stringify({
  BackendState: process.env.FAKE_TAILSCALE_STATE ?? 'Running',
  Self: { DNSName: 'builder.example.ts.net.', Capabilities: ['https'] },
}));
`;

function command(root: string, env: NodeJS.ProcessEnv, ...args: string[]) {
  const child = Bun.spawn([process.execPath, launcher, ...args], {
    cwd: root,
    env,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
}

async function fixture(run: (root: string, env: NodeJS.ProcessEnv) => Promise<void>) {
  const servers = [
    Bun.serve({ port: 0, fetch: () => new Response() }),
    Bun.serve({ port: 0, fetch: () => new Response() }),
  ];
  const ports = { acme: servers[0]?.port, 'api.acme': servers[1]?.port };
  for (const server of servers) {
    server.stop(true);
  }
  await inRepo(
    {
      'package.json': manifest('acme'),
      'apps/api/package.json': manifest('api', true),
      'apps/web/package.json': manifest('web', true),
      'ports.json': JSON.stringify(ports),
      'node_modules/.bin/portless': proxy,
      'bin/tailscale': tailscale,
    },
    async (root) => {
      chmodSync(path.join(root, 'node_modules/.bin/portless'), 0o755);
      chmodSync(path.join(root, 'bin/tailscale'), 0o755);
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        FORCE_COLOR: '0',
        PORTLESS_STATE_DIR: path.join(root, 'proxy-state'),
        PORTLESS_HTTPS: '0',
        PORTLESS_TAILSCALE: '0',
        PATH: `${root}/bin:${process.env['PATH']}`,
      };
      delete env['NO_COLOR'];
      try {
        await run(root, env);
      } finally {
        await command(root, env, '--stop');
      }
    },
  );
}

async function ready(root: string, env: NodeJS.ProcessEnv) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const result = await command(root, env, '--check');
    if (result[0] === 0 && !existsSync(path.join(root, '.data/dev.lock'))) {
      return;
    }
  }
  throw new Error('fixture servers did not start');
}

function record(root: string): {
  pid: number;
  children: number[];
} {
  return JSON.parse(readFileSync(DevRun.runRecordPath(root), 'utf-8'));
}

test('partial restart keeps both runners servers; stop clears all and preserves another checkout', async () => {
  await fixture(async (root, env) => {
    const first = command(root, env);
    await ready(root, env);
    const original = record(root).children;
    const failed = original[0];
    const reused = original[1];
    if (!failed || !reused) {
      throw new Error('missing fixture server');
    }
    process.kill(failed, 'SIGTERM');
    for (let i = 0; i < 80; i++) {
      const result = await command(root, env, '--check');
      if (result[0] !== 0) {
        break;
      }
    }
    const second = command(root, env);
    await ready(root, env);
    expect(record(root).children).toContain(reused);
    expect(record(root).children.length).toBe(3);
    await fixture(async (other, otherEnv) => {
      const foreign = command(other, otherEnv);
      await ready(other, otherEnv);
      const result0 = await command(root, env, '--stop');
      expect(result0[0]).toBe(0);
      const result1 = await command(root, env, '--check');
      expect(result1[0]).toBe(1);
      const result2 = await command(other, otherEnv, '--check');
      expect(result2[0]).toBe(0);
      await command(other, otherEnv, '--stop');
      await foreign;
    });
    await Promise.all([first, second]);
  });
}, 20_000);

test('sharing is on for each app and reports both URLs on start, reuse and check', async () => {
  await fixture(async (root, env) => {
    delete env['PORTLESS_TAILSCALE'];
    const running = command(root, env);
    try {
      await ready(root, env);
      for (const mode of ['reused', 'up']) {
        const [code, output] = await command(root, env, ...(mode === 'up' ? ['--check'] : []));
        expect(code).toBe(0);
        for (const name of ['acme', 'api.acme']) {
          expect(output).toContain(`${mode.padEnd(7)}  http://${name}.localhost:`);
        }
        expect(output.match(/https:\/\/builder\.example\.ts\.net:/gu)).toHaveLength(2);
      }
    } finally {
      await command(root, env, '--stop');
    }
    const [code, started] = await running;
    expect(code).toBe(0);
    expect(
      started.match(/started {2}http:\/\/\S+ {2}https:\/\/builder\.example\.ts\.net:/gu),
    ).toHaveLength(2);
    const [, down] = await command(root, env, '--check');
    expect(down).not.toContain('ts.net');
  });
}, 20_000);

test('an unavailable tailnet falls back to local-only with one explanation', async () => {
  await fixture(async (root, env) => {
    delete env['PORTLESS_TAILSCALE'];
    env['FAKE_TAILSCALE_STATE'] = 'Stopped';
    const running = command(root, env);
    try {
      await ready(root, env);
      const [code, output] = await command(root, env, '--check');
      expect(code).toBe(0);
      expect(output).not.toContain('ts.net');
    } finally {
      await command(root, env, '--stop');
    }
    const [code, output, stderr] = await running;
    expect(code).toBe(0);
    expect(stderr).toBe('');
    expect(output.split('\n').filter((line) => line.startsWith('Local only'))).toEqual([
      'Local only: Tailscale not connected.',
    ]);
  });
}, 20_000);

test('a Serve refusal retries locally once and disables sharing for later apps', async () => {
  await fixture(async (root, env) => {
    delete env['PORTLESS_TAILSCALE'];
    env['FAKE_SERVE_REFUSAL'] = '1';
    const running = command(root, env);
    try {
      await ready(root, env);
      const [code, output] = await command(root, env);
      expect(code).toBe(0);
      expect(output).toContain('Every dev server already runs');
      expect(output).not.toContain('Local only');
      expect(output).not.toContain('ts.net');
    } finally {
      await command(root, env, '--stop');
    }
    const [code, output, stderr] = await running;
    expect(code).toBe(0);
    expect(
      output.match(/Local only: Tailscale Serve refused \(serve config denied\)/gu),
    ).toHaveLength(1);
    expect(stderr.match(/serve config denied/gu)).toHaveLength(1);
  });
}, 20_000);

test('an unrelated crash while sharing stops the run instead of retrying locally', async () => {
  await fixture(async (root, env) => {
    delete env['PORTLESS_TAILSCALE'];
    env['FAKE_CRASH'] = '1';
    const [code, output, stderr] = await command(root, env);
    expect(code).toBe(1);
    expect(stderr).toContain('stopped while it started');
    expect(output).not.toContain('Local only');
  });
}, 20_000);

test('stop recovers detached supervisors after their launcher is killed', async () => {
  await fixture(async (root, env) => {
    const running = command(root, env);
    await ready(root, env);
    process.kill(record(root).pid, 'SIGKILL');
    const [orphaned] = await command(root, env, '--check');
    expect(orphaned).toBe(0);
    const [stopped] = await command(root, env, '--stop');
    expect(stopped).toBe(0);
    const [down] = await command(root, env, '--check');
    expect(down).toBe(1);
    const [exit] = await running;
    expect(exit).not.toBe(0);
  });
}, 20_000);
