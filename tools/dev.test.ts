import { expect, test } from 'bun:test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import * as Dev from '@tools/dev';
import * as DevLock from '@tools/dev-lock';
import * as DevProxy from '@tools/dev-proxy';
import * as DevRun from '@tools/dev-run';
import { inRepo } from '@tools/testing/in-repo';

const app = (dev: string | null, tags: string[] = []) =>
  JSON.stringify({
    nx: { tags, targets: dev ? { dev: { options: { command: dev } } } : {} },
  });

test('dev defaults to HTTPS on the unprivileged proxy port', () => {
  expect(Dev.portlessDefaults).toEqual({ PORTLESS_HTTPS: '1', PORTLESS_PORT: '1355' });
});

const cli = () => '/bin/tailscale';

test('tailnet preflight requires a connected node with HTTPS capability', () => {
  const self = { DNSName: 'DEVELOPER.example.ts.net.' };
  const status =
    (state: string, node: unknown = self) =>
    () =>
      JSON.stringify({ BackendState: state, Self: node });
  expect(
    DevProxy.tailnetStatus('0', () => {
      throw new Error('must not probe');
    }),
  ).toEqual({
    reason: 'Tailscale sharing disabled',
  });
  expect(DevProxy.tailnetStatus('false', cli)).toEqual({ reason: 'Tailscale sharing disabled' });
  expect(DevProxy.operatorRefusal('my-user', 'my-user')).toBeUndefined();
  expect(DevProxy.operatorRefusal(undefined, 'my-user')).toBeUndefined();
  expect(DevProxy.operatorRefusal('other-user', 'my-user')).toBe(
    'current user is not the Tailscale operator',
  );
  expect(DevProxy.operatorRefusal('', 'my-user')).toBe('no Tailscale operator is set');
  expect(DevProxy.tailnetStatus(undefined, () => null)).toEqual({
    reason: 'Tailscale not installed',
  });
  expect(DevProxy.tailnetStatus(undefined, cli, status('Stopped'))).toEqual({
    reason: 'Tailscale not connected',
  });
  expect(DevProxy.tailnetStatus(undefined, cli, status('Running'))).toEqual({
    reason: 'Tailscale HTTPS certificates not enabled',
  });
  expect(DevProxy.tailnetStatus(undefined, cli, () => '{')).toEqual({
    reason: 'could not read Tailscale status',
  });
  for (const capabilities of [
    { Capabilities: ['https'] },
    { CapMap: { 'https://tailscale.com/cap/https': [] } },
  ]) {
    expect(
      DevProxy.tailnetStatus(undefined, cli, status('Running', { ...self, ...capabilities }), () =>
        DevProxy.operatorRefusal(null),
      ),
    ).toEqual({
      host: 'developer.example.ts.net',
    });
  }
});

test('the apps with a dev target get portless names and a health path', async () => {
  const apps = await inRepo(
    {
      'package.json': JSON.stringify({ name: 'acme' }),
      'apps/web/package.json': app('vite'),
      'apps/api/package.json': app('bun --watch src/main.ts', ['platform:server']),
      'apps/cli/package.json': app(null),
    },
    Dev.devApps,
  );
  expect(apps.toSorted((a, b) => a.folder.localeCompare(b.folder))).toEqual([
    {
      folder: 'apps/api',
      name: 'api.acme',
      command: ['bun', '--watch', 'src/main.ts'],
      health: '/health',
    },
    { folder: 'apps/web', name: 'acme', command: ['vite'], health: '/' },
  ]);
});

test('--only filters devApps to the requested folders', async () => {
  expect(Dev.onlyFolders(['bun', 'tools/dev.ts'])).toBeNull();
  const filter = Dev.onlyFolders(['bun', 'tools/dev.ts', '--only', 'apps/web,apps/api']);
  expect(filter).toEqual(new Set(['apps/web', 'apps/api']));
  const apps = await inRepo(
    {
      'package.json': JSON.stringify({ name: 'acme' }),
      'apps/web/package.json': app('vite'),
      'apps/api/package.json': app('bun --watch src/main.ts', ['platform:server']),
      'apps/native/package.json': app('bun run dev'),
    },
    (root) => Dev.devApps(root, filter),
  );
  expect(apps.map((entry) => entry.folder).toSorted()).toEqual(['apps/api', 'apps/web']);
});

test('a server counts as up only when it answers its health path for its host name', async () => {
  const server = Bun.serve({
    port: 0,
    fetch: (request) =>
      new URL(request.url).pathname === '/health' &&
      request.headers.get('host') === 'api.acme.localhost:1355'
        ? new Response('ok')
        : new Response('no route', { status: 404 }),
  });
  try {
    expect(await DevProxy.isUp(`http://api.acme.localhost:${server.port}`, '/health')).toBe(false);
    const proxyLike = Bun.serve({
      port: 0,
      fetch: (request) =>
        request.headers.get('host')?.startsWith('api.acme.localhost') &&
        new URL(request.url).pathname === '/health'
          ? new Response('ok')
          : new Response('{"error":"not_found"}', { status: 404 }),
    });
    try {
      const url = `http://api.acme.localhost:${proxyLike.port}`;
      expect(await DevProxy.isUp(url, '/health')).toBe(true);
      expect(await DevProxy.isUp(url, '/missing')).toBe(false);
      expect(await DevProxy.isUp('http://api.acme.localhost:1', '/health')).toBe(false);
    } finally {
      proxyLike.stop(true);
    }
  } finally {
    server.stop(true);
  }
});

test('the TLS health probe trusts the proxy CA and verifies the route hostname', async () => {
  await inRepo(
    {
      'openssl.cnf': [
        '[req]',
        'distinguished_name=dn',
        'x509_extensions=ext',
        'prompt=no',
        '[dn]',
        'CN=api.acme.localhost',
        '[ext]',
        'subjectAltName=DNS:api.acme.localhost',
      ].join('\n'),
    },
    async (root) => {
      const cert = path.join(root, 'ca.pem');
      const key = path.join(root, 'key.pem');
      const result = Bun.spawnSync(
        [
          'openssl',
          'req',
          '-x509',
          '-newkey',
          'rsa:2048',
          '-nodes',
          '-days',
          '1',
          '-config',
          'openssl.cnf',
          '-keyout',
          key,
          '-out',
          cert,
        ],
        { cwd: root },
      );
      expect(result.exitCode).toBe(0);
      const server = Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        tls: { key: Bun.file(key), cert: Bun.file(cert) },
        fetch: () => new Response('ok', { headers: { 'x-portless': '1' } }),
      });
      try {
        const url = `https://api.acme.localhost:${server.port}`;
        expect(await DevProxy.isUp(url, '/health', cert)).toBe(true);
        expect(await DevProxy.proxyIsRunning(url, cert)).toBe(true);
        // A CA that does not sign the proxy certificate still detects the proxy.
        expect(await DevProxy.proxyIsRunning(url, key)).toBe(true);
        await expect(DevProxy.verifyProxyCA(url, cert)).resolves.toBeUndefined();
        await expect(DevProxy.verifyProxyCA(url, key)).rejects.toThrow(
          'does not match the local CA',
        );
        expect(await DevProxy.isUp(url, '/health', key)).toBe(false);
        expect(
          await DevProxy.isUp(`https://wrong.acme.localhost:${server.port}`, '/health', cert),
        ).toBe(false);
      } finally {
        server.stop(true);
      }
      expect(await DevProxy.proxyIsRunning(`https://api.acme.localhost:${server.port}`, cert)).toBe(
        false,
      );
    },
  );
});

test('a second run waits for the lock, and a lock from an ended process is taken over', async () => {
  await inRepo({}, async (root) => {
    const file = path.join(root, '.data/dev.lock');
    const release = await DevLock.acquireLock(file);
    expect(existsSync(file)).toBe(true);
    await expect(DevLock.acquireLock(file, 300)).rejects.toThrow('holds');
    release();
    expect(existsSync(file)).toBe(false);
    // PID 2 to the power 22 is above the macOS and Linux limits, so no process has it.
    writeFileSync(file, String(2 ** 22));
    const again = await DevLock.acquireLock(file, 300);
    again();
  });
});

/** A process that sleeps until it is killed, standing in for a dev run or a server. */
const sleeper = () => Bun.spawn(['sleep', '30']);
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** Writes the run record that a dev run leaves while its servers run. */
function record(root: string, pid: number, children: number[], legacy = {}) {
  mkdirSync(path.dirname(DevRun.runRecordPath(root)), { recursive: true });
  writeFileSync(DevRun.runRecordPath(root), JSON.stringify({ pid, children, ...legacy }));
}

test('--stop stops the run and the servers that its record names, then removes the record', async () => {
  await inRepo({}, async (root) => {
    const runner = sleeper();
    const server = sleeper();
    record(root, runner.pid, [server.pid]);
    // The run stops its own servers on SIGTERM. Here the server is killed when the runner exits.
    void runner.exited.then(() => server.kill());
    const identify = (pid: number) =>
      ({
        [runner.pid]: `bun ${root}/tools/dev.ts`,
        [server.pid]: `${root}/node_modules/.bin/portless run --name web`,
      })[pid] ?? '';
    const live = (pid: number) => (alive(pid) ? identify(pid) : '');
    expect(await DevRun.stopRun(root, { timeoutMs: 5000, identify: live })).toBe(true);
    await Promise.all([runner.exited, server.exited]);
    expect([alive(runner.pid), alive(server.pid)]).toEqual([false, false]);
    expect(existsSync(DevRun.runRecordPath(root))).toBe(false);
  });
});

test('--stop never signals a PID that another program reuses, and a checkout with no record stops nothing', async () => {
  await inRepo({}, async (root) => {
    expect(await DevRun.stopRun(root)).toBe(false);
    const stranger = sleeper();
    record(root, stranger.pid, [stranger.pid]);
    expect(await DevRun.stopRun(root, { identify: () => 'vim notes.md' })).toBe(false);
    expect(alive(stranger.pid)).toBe(true);
    expect(existsSync(DevRun.runRecordPath(root))).toBe(false);
    stranger.kill();
    await stranger.exited;
  });
});

test('--stop kills an orphaned server even with a legacy tailnet record', async () => {
  await inRepo({}, async (root) => {
    const server = sleeper();
    // PID 2 to the power 22 is above the macOS and Linux limits, so the run is gone.
    record(root, 2 ** 22, [server.pid], { tailnet: { port: 12_345 } });
    const identify = (pid: number) =>
      pid === server.pid && alive(pid) ? `${root}/node_modules/.bin/portless run` : '';
    expect(await DevRun.stopRun(root, { timeoutMs: 300, identify })).toBe(true);
    await server.exited;
    expect(alive(server.pid)).toBe(false);
  });
});
