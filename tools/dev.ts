import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

import * as Apps from '@tools/apps';
import * as DevLock from '@tools/dev-lock';
import * as DevProxy from '@tools/dev-proxy';
import type { TailnetStatus } from '@tools/dev-proxy';
import * as DevRun from '@tools/dev-run';
import * as BuildMachine from '@tools/native/build-machine';

/**
 * The one way to start the dev servers: `mise exec -- bun run dev`. Each app
 * with an Nx `dev` target runs through portless, at a stable name such as
 * `https://<project>.localhost:1355`. A server that already answers is used
 * again, and only a missing one starts. A lock file stops two runs from
 * starting the same server. `--check` prints the state and exits 1 when a
 * server is down. `--stop` stops the servers that a run in this checkout
 * started, and no others. See docs/contributing/setup/local-development.md.
 */

export type DevApp = {
  readonly folder: string;
  readonly name: string;
  readonly command: ReadonlyArray<string>;
  readonly health: string;
};

export const portlessDefaults = { PORTLESS_PORT: '1355', PORTLESS_HTTPS: '1' };

/** Reads `--only <folder,...>` when present, or null to select every dev app. */
export function onlyFolders(argv: ReadonlyArray<string>): ReadonlySet<string> | null {
  const index = argv.indexOf('--only');
  const raw = index === -1 ? undefined : argv[index + 1];
  if (!raw) {
    return null;
  }
  const entries = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.length > 0 ? new Set(entries) : null;
}

/**
 * The apps under `apps/` with an Nx `dev` target. The `web` app gets the bare
 * project name. Any other app gets `<app>.<project>`. A server app, tagged
 * `platform:server`, answers `/health`. Any other app answers `/`.
 */
export function devApps(root: string, only: ReadonlySet<string> | null = null): DevApp[] {
  const project = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf-8')).name;
  const apps = path.join(root, 'apps');
  if (!existsSync(apps)) {
    return [];
  }
  return readdirSync(apps, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const file = path.join(apps, entry.name, 'package.json');
      if (!existsSync(file)) {
        return [];
      }
      const manifest = JSON.parse(readFileSync(file, 'utf-8'));
      const command: string | undefined = manifest.nx?.targets?.dev?.options?.command;
      if (!command) {
        return [];
      }
      const folder = `apps/${entry.name}`;
      if (only && !only.has(folder)) {
        return [];
      }
      const server = Apps.isServerApp(manifest);
      return [
        {
          folder,
          name: entry.name === 'web' ? project : `${entry.name}.${project}`,
          command: command.split(/\s+/u),
          health: server ? '/health' : '/',
        },
      ];
    })
    .toSorted(
      (a, b) =>
        Number(b.health === '/health') - Number(a.health === '/health') ||
        a.folder.localeCompare(b.folder),
    );
}

function pick(env: NodeJS.ProcessEnv, keys: ReadonlyArray<string>): Record<string, string> {
  return Object.fromEntries(keys.flatMap((key) => (env[key] ? [[key, env[key]]] : [])));
}

const portless = (root: string) => path.join(root, 'node_modules/.bin/portless');
const portlessEnv = () => ({
  ...portlessDefaults,
  ...pick(process.env, Object.keys(portlessDefaults)),
});

/** The URL that portless gives a name, with the worktree prefix it adds in a linked worktree. */
export function urlOf(root: string, name: string): string {
  const run = Bun.spawnSync([portless(root), 'get', name], {
    cwd: root,
    env: { ...process.env, ...portlessEnv() },
  });
  const url = run.stdout.toString().trim();
  if (run.exitCode !== 0 || !URL.canParse(url)) {
    throw new Error(`portless get ${name} failed: ${run.stderr.toString().trim()}`);
  }
  return url;
}

async function waitUntilUp(
  url: string,
  health: string,
  child: Bun.Subprocess,
  remember: () => void,
): Promise<boolean> {
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    if (child.exitCode !== null || child.signalCode !== null) {
      return false;
    }
    remember();
    if (await DevProxy.isUp(url, health)) {
      return true;
    }
    await Bun.sleep(500);
  }
  throw new Error(`${url} did not answer ${health} within 120 seconds.`);
}

/** Portless get returns only the local URL. List associates Serve URLs with active routes. */
function sharedUrls(root: string): Map<string, string> {
  const { FORCE_COLOR: _forceColor, ...env } = process.env;
  const result = Bun.spawnSync([portless(root), 'list'], {
    cwd: root,
    env: { ...env, ...portlessEnv(), NO_COLOR: '1' },
  });
  const urls = new Map<string, string>();
  let local: string | undefined;
  for (const line of result.stdout.toString().split('\n')) {
    const route = /^\s*(https?:\/\/\S+)\s+->/u.exec(line)?.[1];
    if (route) {
      local = route;
    } else {
      const tailnet = /^\s*tailscale:\s+(https:\/\/\S+)/u.exec(line)?.[1];
      if (local && tailnet) {
        urls.set(local, tailnet);
      }
    }
  }
  return urls;
}

async function ensureProxy(root: string) {
  // Auto-start in portless run tries to install its CA even without a TTY.
  // Start explicitly so system trust remains a separate human action.
  const proxy = Bun.spawn([portless(root), 'proxy', 'start', '--skip-trust'], {
    cwd: root,
    env: { ...process.env, ...portlessEnv() },
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if ((await proxy.exited) !== 0) {
    throw new Error('Could not start the local portless proxy.');
  }
}

async function prepareProxy(
  root: string,
  urls: Map<string, string>,
  status: ReadonlyArray<{ app: DevApp; up: boolean }>,
) {
  const firstUrl = urls.values().next().value;
  if (!firstUrl || status.every(({ up }) => up)) {
    return;
  }
  const running = await DevProxy.proxyIsRunning(firstUrl);
  if (
    !running &&
    firstUrl.startsWith('http:') &&
    (await DevProxy.proxyIsRunning(firstUrl.replace(/^http:/u, 'https:')))
  ) {
    throw new Error(
      'The running portless proxy uses HTTPS but the local state reports HTTP. Check PORTLESS_STATE_DIR.',
    );
  }
  if (!running) {
    await ensureProxy(root);
    for (const { app } of status) {
      urls.set(app.name, urlOf(root, app.name));
    }
  } else if (
    new URL(firstUrl).protocol === 'http:' &&
    !['0', 'false'].includes(portlessEnv().PORTLESS_HTTPS ?? '')
  ) {
    throw new Error(
      'The shared portless proxy is using HTTP. Restart it with HTTPS when no other checkout needs it.',
    );
  }
  await DevProxy.verifyProxyCA(urls.values().next().value ?? firstUrl);
}

function startApp(
  root: string,
  app: DevApp,
  apps: ReadonlyArray<DevApp>,
  urls: Map<string, string>,
  tailnet: TailnetStatus,
) {
  const urlFor = (folder: string) =>
    urls.get(apps.find((candidate) => candidate.folder === folder)?.name ?? '');
  // Each client app proxies the sync socket to the API, and the API accepts
  // the origin of each client app. The socket of a native app goes to the
  // API directly and carries the origin of the API itself, so the API
  // accepts its own origin too, also at the device port where a pool device
  // reaches it. See docs/contributing/setup/native.md#the-dev-server-link.
  const api = urlFor('apps/api');
  const origins = [
    ...apps.filter((other) => other.health === '/').map((other) => urls.get(other.name)),
    api,
    ...(api ? [BuildMachine.deviceUrl(api, BuildMachine.devicePortOf())] : []),
    ...(process.env['SYNC_ORIGINS']?.split(',') ?? []),
  ].join(',');
  const links = pick(
    { DEV_API_URL: urlFor('apps/api'), SYNC_ORIGINS: origins },
    app.folder === 'apps/api' ? ['SYNC_ORIGINS'] : ['DEV_API_URL', 'SYNC_ORIGINS'],
  );
  return Bun.spawn([portless(root), 'run', '--name', app.name, ...app.command], {
    cwd: path.join(root, app.folder),
    env: {
      ...process.env,
      ...portlessEnv(),
      ...links,
      PORTLESS_TAILSCALE: 'host' in tailnet ? '1' : '0',
      // Clutch uses private Serve, never public Funnel.
      PORTLESS_FUNNEL: '0',
      DEV_TAILNET_HOST: 'host' in tailnet ? tailnet.host : '',
    },
    // A terminal Ctrl+C should reach only the launcher.
    detached: true,
    stdout: 'inherit',
    stderr: 'host' in tailnet ? 'pipe' : 'inherit',
  });
}

async function startMissing(
  root: string,
  status: ReadonlyArray<{ app: DevApp; up: boolean }>,
  urls: Map<string, string>,
  children: Bun.Subprocess[],
  stopped: () => boolean,
  log: (status: string, app: DevApp, shared: ReadonlyMap<string, string>) => void,
) {
  let sharing: TailnetStatus | undefined;
  const apps = status.map(({ app }) => app);
  const remember = () => DevRun.writeRunRecord(root, children);
  for (const { app, up } of status) {
    if (stopped()) {
      return;
    }
    if (up) {
      log('reused', app, sharedUrls(root));
      continue;
    }
    if (!sharing) {
      sharing = DevProxy.tailnetStatus(process.env['PORTLESS_TAILSCALE']);
      if ('reason' in sharing) {
        console.log(`Local only: ${sharing.reason}.`);
      }
    }
    const url = urls.get(app.name) ?? '';
    for (;;) {
      const child = startApp(root, app, apps, urls, sharing);
      children.push(child);
      const diagnostic = child.stderr ? DevProxy.serveDiagnostics(child.stderr) : undefined;
      if (await waitUntilUp(url, app.health, child, remember)) {
        remember();
        log('started', app, sharedUrls(root));
        break;
      }
      if (stopped()) {
        return;
      }
      const reason = diagnostic?.() ?? '';
      // Only a Tailscale or Serve error falls back to local; any other crash stops the run.
      if (!('host' in sharing) || !/\b(?:tailscale|serve)\b/iu.test(reason)) {
        throw new Error(`${url} stopped while it started (exit ${child.exitCode}).`);
      }
      children.pop();
      sharing = { reason: `Tailscale Serve refused (${reason})` };
      console.log(`Local only: ${sharing.reason}.`);
    }
  }
}

async function main(root: string, check: boolean): Promise<number> {
  if (process.argv.includes('--stop')) {
    const release = await DevLock.acquireLock(path.join(root, '.data/dev.lock'));
    try {
      console.log(
        (await DevRun.stopRun(root))
          ? 'Stopped the dev servers that this checkout started.'
          : 'No dev run in this checkout. Nothing to stop.',
      );
      return 0;
    } finally {
      release();
    }
  }
  const apps = devApps(root, onlyFolders(process.argv));
  const urls = new Map(apps.map((app) => [app.name, urlOf(root, app.name)]));
  const state = () =>
    Promise.all(
      apps.map(async (app) => ({
        app,
        up: await DevProxy.isUp(urls.get(app.name) ?? '', app.health),
      })),
    );
  const log = (status: string, app: DevApp, shared: ReadonlyMap<string, string>) => {
    const local = urls.get(app.name) ?? '';
    const remote = shared.get(local);
    console.log(`${status.padEnd(7)}  ${local}${remote ? `  ${remote}` : ''}  (${app.folder})`);
  };
  if (check) {
    const now = await state();
    const shared = sharedUrls(root);
    for (const { app, up } of now) {
      log(up ? 'up' : 'down', app, shared);
    }
    return now.every(({ up }) => up) ? 0 : 1;
  }
  const release = await DevLock.acquireLock(path.join(root, '.data/dev.lock'));
  const children: Bun.Subprocess[] = [];
  // A stop signal reaches the servers that this run started, also while they start.
  let stopping: Promise<void> | undefined;
  const stop = () => {
    stopping ??= (async () => {
      // Serve updates replace a shared config. Let each supervisor exit before signaling the next.
      for (const child of children) {
        if (child.exitCode === null) {
          await DevRun.stopOwnedChild(child);
        }
      }
    })();
    return stopping;
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    await prepareProxy(root, urls, await state());
    await startMissing(root, await state(), urls, children, () => stopping !== undefined, log);
  } catch (error) {
    await stop();
    DevRun.finishOwnedRun(root, children);
    throw error;
  } finally {
    release();
  }
  if (children.length === 0) {
    console.log('Every dev server already runs. Nothing started.');
    return 0;
  }
  const codes = await Promise.all(children.map((child) => child.exited));
  await DevRun.finishRun(root, children);
  return codes.find((code) => code !== 0) ?? 0;
}

if (import.meta.main) {
  try {
    if (process.argv.includes('--sweep')) {
      for (const removed of DevRun.sweepRuns(process.cwd())) {
        console.log(`Removed orphaned dev resources of ${removed}.`);
      }
    } else {
      process.exitCode = await main(process.cwd(), process.argv.includes('--check'));
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
