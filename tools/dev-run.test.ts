import { expect, test } from 'bun:test';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import * as DevLock from '@tools/dev-lock';
import * as DevRun from '@tools/dev-run';
import { inRepo } from '@tools/testing/in-repo';

/** A `tailscale` on PATH that serves a Serve config from a file and turns ports off in it. */
const fakeTailscale = `#!${process.execPath}
const file = process.env.FAKE_SERVE_CONFIG;
const config = await Bun.file(file).json();
const args = process.argv.slice(2);
if (args.join(' ') === 'serve status --json') {
  console.log(JSON.stringify(config));
} else if (args[0] === 'serve' && args.at(-1) === 'off') {
  const port = args.find((arg) => arg.startsWith('--https=')).slice('--https='.length);
  delete config.TCP[port];
  for (const key of Object.keys(config.Web)) if (key.endsWith(':' + port)) delete config.Web[key];
  await Bun.write(file, JSON.stringify(config));
}
`;

const host = 'builder.example.ts.net';
const proxy = (port: number) => ({ Handlers: { '/': { Proxy: `http://127.0.0.1:${port}` } } });
// 8443 still proxies to its recorded app port 3000; another owner took 8444 over.
const serve = {
  TCP: { '8443': { HTTPS: true }, '8444': { HTTPS: true } },
  Web: { [`${host}:8443`]: proxy(3000), [`${host}:8444`]: proxy(9999) },
};
const shared = (port: number, servePort: number) => ({
  hostname: `app${servePort}.localhost`,
  port,
  pid: 424_242,
  registeredAt: 1,
  tailscaleUrl: `https://${host}:${servePort}`,
  tailscaleHttpsPort: servePort,
});

/** Run with process.env changed; Serve cleanup resolves tailscale from it at call time. */
async function withEnv(vars: Record<string, string>, run: () => Promise<unknown>) {
  const saved = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]));
  Object.assign(process.env, vars);
  try {
    await run();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) {
        Reflect.deleteProperty(process.env, key);
      } else {
        process.env[key] = value;
      }
    }
  }
}

const routes = (repo: string, ...entries: ReturnType<typeof shared>[]) => ({
  file: `${repo}/routes.json`,
  entries,
});

test.each([
  ['stop', false, (root: string) => DevRun.stopRun(root)],
  ['a finished run', false, (root: string) => DevRun.finishOwnedRun(root, [])],
  ['sweep of a deleted checkout', true, (root: string) => DevRun.sweepRuns(path.dirname(root))],
])(
  '%s removes the Serve rule still on its app and keeps a replaced one',
  async (_, deleted, cleanUp) => {
    const files = { 'bin/tailscale': fakeTailscale, 'serve.json': JSON.stringify(serve) };
    await inRepo(files, async (repo) => {
      chmodSync(path.join(repo, 'bin/tailscale'), 0o755);
      expect(Bun.spawnSync(['git', 'init', repo]).exitCode).toBe(0);
      const root = path.join(repo, 'checkout');
      const env = {
        PATH: `${repo}/bin:${process.env['PATH']}`,
        FAKE_SERVE_CONFIG: `${repo}/serve.json`,
      };
      await withEnv(env, async () => {
        DevRun.saveRunRecord(root, {
          pid: 0,
          children: [],
          routes: routes(repo, shared(3000, 8443), shared(4000, 8444)),
        });
        if (deleted) {
          rmSync(root, { recursive: true });
        }
        await cleanUp(root);
      });
      const left = JSON.parse(readFileSync(`${repo}/serve.json`, 'utf-8')).Web;
      expect(Object.keys(left)).toEqual([`${host}:8444`]);
    });
  },
);

test('stop kills its owned processes before a failed Serve cleanup and keeps the record', async () => {
  await inRepo({ 'bin/.keep': '' }, async (repo) => {
    expect(Bun.spawnSync(['git', 'init', repo]).exitCode).toBe(0);
    const child = Bun.spawn(['sleep', '30']);
    DevRun.saveRunRecord(repo, { pid: 0, children: [], routes: routes(repo, shared(3000, 8443)) });
    DevRun.writeRunRecord(repo, [child], { portlessStateDir: repo });
    const identify = () => `${repo}/node_modules/.bin/portless`;
    await withEnv({ PATH: `${repo}/bin` }, async () => {
      await expect(DevRun.stopRun(repo, { timeoutMs: 100, identify })).rejects.toThrow(
        'tailscale is unavailable',
      );
    });
    await child.exited;
    expect(child.signalCode).toBe('SIGTERM');
    expect(existsSync(DevRun.runRecordPath(repo))).toBe(true);
  });
});

test('sweep ignores a legacy tailnet field and removes only recorded local routes', async () => {
  const entries = [
    { hostname: 'owned.localhost', port: 1234, pid: 42, registeredAt: 1 },
    { hostname: 'replaced.localhost', port: 5555, pid: 42, registeredAt: 2 },
    { hostname: 'foreign.localhost', port: 4567, pid: 99, registeredAt: 1 },
  ];
  await inRepo({ 'routes.json': JSON.stringify(entries) }, (root) => {
    expect(Bun.spawnSync(['git', 'init', root]).exitCode).toBe(0);
    const gone = path.join(root, 'gone');
    const file = path.join(root, 'routes.json');
    const legacy = {
      pid: 0,
      children: [],
      tailnet: {
        port: 12_345,
        target: 'http://127.0.0.1:1234',
        url: 'https://example.test:12345',
      },
    };
    DevRun.saveRunRecord(gone, {
      ...legacy,
      routes: {
        file,
        entries: entries.slice(0, 2).map((entry) => ({ ...entry, registeredAt: 1 })),
      },
    });
    DevRun.saveRunRecord(root, legacy);
    rmSync(gone, { recursive: true });
    expect(DevRun.sweepRuns(root)).toEqual([gone]);
    expect(DevRun.sweepRuns(root)).toEqual([]);
    expect(JSON.parse(readFileSync(file, 'utf-8'))).toEqual(entries.slice(1));
    expect(readdirSync(path.join(root, '.git/dev-runs'))).toHaveLength(1);
  });
});

test('acquireLock waits on fresh empty lock, reclaims stale empty lock, and rethrows non-EEXIST errors', async () => {
  await inRepo({}, async (root) => {
    const lockFile = path.join(root, '.data/dev.lock');
    mkdirSync(path.dirname(lockFile), { recursive: true });

    // Fresh empty lock file: creator has not flushed PID yet, so acquireLock must not unlink it.
    writeFileSync(lockFile, '');
    await expect(DevLock.acquireLock(lockFile, 80)).rejects.toThrow('initializing');
    expect(existsSync(lockFile)).toBe(true);

    // Backdated empty lock (>1000ms old): treated as stale and reclaimed cleanly.
    const old = new Date(Date.now() - 5000);
    utimesSync(lockFile, old, old);
    const release = await DevLock.acquireLock(lockFile, 500);
    expect(readFileSync(lockFile, 'utf-8')).toBe(String(process.pid));
    release();
    expect(existsSync(lockFile)).toBe(false);

    // Dead PID lock: reclaimed immediately even with fresh mtime.
    writeFileSync(lockFile, '99999999');
    const releaseDead = await DevLock.acquireLock(lockFile, 500);
    expect(readFileSync(lockFile, 'utf-8')).toBe(String(process.pid));
    releaseDead();

    // Non-EEXIST filesystem error (read-only directory -> EACCES): rethrown immediately without spinning.
    const readonlyDir = path.join(root, 'readonly');
    mkdirSync(readonlyDir, { recursive: true });
    chmodSync(readonlyDir, 0o555);
    try {
      await expect(DevLock.acquireLock(path.join(readonlyDir, 'dev.lock'), 5000)).rejects.toThrow();
    } finally {
      chmodSync(readonlyDir, 0o755);
    }
  });
});

test('saveRunRecord uses a PID-qualified temp file and leaves no stray temp files', async () => {
  await inRepo({}, (root) => {
    expect(Bun.spawnSync(['git', 'init', root]).exitCode).toBe(0);
    DevRun.saveRunRecord(root, { pid: process.pid, children: [] });
    const dir = path.join(root, '.git/dev-runs');
    const files = readdirSync(dir);
    expect(files).toHaveLength(1);
    expect(files[0]?.endsWith('.json')).toBe(true);
    expect(files.some((name) => name.endsWith('.tmp'))).toBe(false);
  });
});
