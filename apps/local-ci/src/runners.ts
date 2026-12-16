import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { parse } from 'yaml';

import * as Config from '@/config';
import * as Github from '@/github';
import { createRunnerQueue } from '@/runner-queue';
import * as SandboxOptions from '@/sandbox-options';

export type RunnerRepoConfig = {
  image: string;
  labels: string[];
  cpus?: number;
  memory?: string;
  shm_size?: string;
  sticky_caches?: boolean;
};

export type RunnersConfig = {
  poll_seconds: number;
  max_slots: number;
  docker_network?: string;
  nx_cache_url?: string;
  nx_cache_token_file?: string;
  cache_base?: string;
  defaults: { cpus: number; memory: string; shm_size: string };
  repos: globalThis.Record<string, RunnerRepoConfig>;
};

type FetchResult = { status: number; etag?: string | null | undefined; data?: unknown };
export type RunnersIo = {
  fetchJson: (token: string, route: string, etag?: string) => Promise<FetchResult>;
  postJson: (token: string, route: string, body?: unknown) => Promise<unknown>;
  del: (token: string, route: string) => Promise<void>;
  spawnRunner: (
    args: string[],
    stdin: string,
    extraEnv: globalThis.Record<string, string>,
  ) => Promise<number>;
  readPrivate: (file: string) => string;
  mkdir: (dir: string) => Promise<unknown>;
  exists: (file: string) => boolean;
  now: () => number;
  wait: (milliseconds: number, signal: AbortSignal) => Promise<void>;
  hostname: () => string;
};

async function quiet<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch {
    return null;
  }
}

async function githubFetch(
  token: string,
  method: string,
  route: string,
  body?: unknown,
  etag?: string,
): Promise<FetchResult> {
  const response = await fetch(`https://api.github.com${route}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      ...(etag ? { 'if-none-match': etag } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 304) {
    return { status: 304, etag: response.headers.get('etag') ?? etag };
  }
  if (!response.ok && response.status !== 204) {
    throw new Error(`GitHub answered ${response.status} to ${method} ${route}`);
  }
  return {
    status: response.status,
    etag: response.headers.get('etag'),
    ...(response.status === 204 ? {} : { data: await response.json() }),
  };
}

async function liveSpawnRunner(
  args: string[],
  stdin: string,
  extraEnv: globalThis.Record<string, string>,
) {
  const proc = Bun.spawn(['docker', ...args], {
    stdin: new Blob([stdin]),
    stdout: 'ignore',
    stderr: 'pipe',
    env: { ...process.env, ...extraEnv },
  });
  const [err, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) {
    console.error(`runner ${args[3] ?? ''} exited ${code}: ${err.slice(-300).trim()}`);
  }
  return code;
}

const defaultIo: RunnersIo = {
  fetchJson: (token, route, etag) => githubFetch(token, 'GET', route, undefined, etag),
  postJson: async (token, route, body) => {
    const res = await githubFetch(token, 'POST', route, body);
    return res.data;
  },
  del: async (token, route) => {
    await githubFetch(token, 'DELETE', route);
  },
  spawnRunner: liveSpawnRunner,
  readPrivate: Config.readPrivate,
  mkdir: (dir) => mkdir(dir, { recursive: true }),
  exists: existsSync,
  now: Date.now,
  async wait(milliseconds, signal) {
    try {
      await delay(milliseconds, null, { signal });
    } catch (error) {
      if (!signal.aborted) {
        throw error;
      }
    }
  },
  hostname: () => os.hostname().split('.')[0] ?? 'spark',
};

function loadRunnersConfig(file = path.join(Config.paths.config, 'runners.yaml')): RunnersConfig {
  const raw = parse(readFileSync(file, 'utf-8')) as Partial<RunnersConfig>;
  return {
    poll_seconds: raw.poll_seconds ?? 10,
    max_slots: raw.max_slots ?? 6,
    defaults: raw.defaults ?? { cpus: 4, memory: '12g', shm_size: '2g' },
    repos: raw.repos ?? {},
    ...(raw.docker_network ? { docker_network: raw.docker_network } : {}),
    ...(raw.nx_cache_url ? { nx_cache_url: raw.nx_cache_url } : {}),
    ...(raw.nx_cache_token_file ? { nx_cache_token_file: raw.nx_cache_token_file } : {}),
    ...(raw.cache_base ? { cache_base: raw.cache_base } : {}),
  };
}

/** Builds `docker run` flags without secrets; caller supplies secret values in env. */
function buildRunnerArgs(
  name: string,
  repo: string,
  rc: RunnerRepoConfig,
  config: RunnersConfig,
  opts: { hasNxToken: boolean; hasMirror: boolean },
) {
  const cpus = rc.cpus ?? config.defaults.cpus;
  const mem = rc.memory ?? config.defaults.memory;
  const shm = rc.shm_size ?? config.defaults.shm_size;
  const cacheBase = config.cache_base ?? Config.paths.cache;
  const args = [
    ...`run --rm -i --name ${name} --label spark-ci=1 --privileged`.split(' '),
    ...`--cpus ${cpus} --memory ${mem} --memory-swap ${mem} --shm-size ${shm}`.split(' '),
    '--mount',
    'type=volume,dst=/var/lib/docker',
  ];
  if (config.docker_network) {
    args.push('--network', config.docker_network);
  }
  const hostDirs: string[] = [];
  if (rc.sticky_caches ?? true) {
    const root = SandboxOptions.stickyRoot(repo, cacheBase);
    const slots = config.nx_cache_url
      ? SandboxOptions.stickyCaches.filter((s) => s.key !== 'nx')
      : SandboxOptions.stickyCaches;
    for (const s of slots) {
      const hostDir = path.join(root, s.key);
      hostDirs.push(hostDir);
      args.push(
        '--mount',
        `type=bind,src=${hostDir},dst=${s.containerPath}`,
        '-e',
        `${s.env}=${s.containerPath}`,
      );
    }
  }
  if (opts.hasMirror) {
    const mirror = path.join(cacheBase, 'mirrors', `${repo}.git`);
    const dst = `/home/runner/.cache/git-mirrors/${repo.replace('/', '__')}.git`;
    args.push('--mount', `type=bind,src=${mirror},dst=${dst},readonly`);
  }
  if (config.nx_cache_url) {
    args.push('-e', `NX_SELF_HOSTED_REMOTE_CACHE_SERVER=${config.nx_cache_url}`);
    if (opts.hasNxToken) {
      args.push('-e', 'NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN');
    }
  }
  args.push(rc.image);
  return { args, hostDirs };
}

export function createRunnerPool(overrides: Partial<RunnersIo> = {}) {
  const io: RunnersIo = { ...defaultIo, ...overrides };
  const activeSlots = new Map<number, { repo: string; name: string; done: Promise<void> }>();
  let polling: Promise<void> | undefined;
  let released = new AbortController();
  const lastCleanup = new Map<string, number>();
  const retryAfter = new Map<string, number>();

  const activeForRepo = (repo: string) =>
    [...activeSlots.values()].filter((s) => s.repo === repo).length;

  const listQueued = createRunnerQueue(io, activeForRepo);
  type Candidate = Awaited<ReturnType<typeof listQueued>>[number];

  async function pruneOffline(repo: string, token: string, prefix: string) {
    if (io.now() - (lastCleanup.get(repo) ?? 0) < 60_000) {
      return;
    }
    lastCleanup.set(repo, io.now());
    const res = await quiet(io.fetchJson(token, `/repos/${repo}/actions/runners?per_page=100`));
    const list = (res?.data as { runners?: { id: number; name: string; status: string }[] })
      ?.runners;
    const active = new Set([...activeSlots.values()].map((slot) => slot.name));
    await Promise.all(
      (list ?? [])
        .filter((r) => r.status === 'offline' && r.name.startsWith(prefix) && !active.has(r.name))
        .map((r) => quiet(io.del(token, `/repos/${repo}/actions/runners/${r.id}`))),
    );
  }

  async function runInSlot(
    slot: number,
    args: string[],
    jitConfig: string,
    extraEnv: globalThis.Record<string, string>,
    failed: () => void,
  ) {
    // Record the slot first, even if Docker throws synchronously.
    await Promise.resolve();
    try {
      if ((await io.spawnRunner(args, `${jitConfig}\n`, extraEnv)) !== 0) {
        failed();
      }
    } catch {
      failed();
      console.error(`runners: slot ${slot} could not start Docker`);
    } finally {
      activeSlots.delete(slot);
      released.abort();
    }
  }

  async function start(
    slot: number,
    item: Candidate,
    config: RunnersConfig,
    token: string,
    nxToken: string,
    cleanup: Promise<void>,
    stop?: AbortSignal,
  ) {
    const cacheBase = config.cache_base ?? Config.paths.cache;
    // A broken image or JIT endpoint must leave a turn for healthy repos.
    const failed = () => {
      retryAfter.set(item.repo, io.now() + Math.max(10_000, config.poll_seconds * 2000));
    };
    try {
      await cleanup;
      const name = `spark-ci-${io.hostname()}-${slot}-${Math.floor(io.now() / 1000)}`;
      const built = buildRunnerArgs(name, item.repo, item.rc, config, {
        hasNxToken: Boolean(nxToken),
        hasMirror: io.exists(path.join(cacheBase, 'mirrors', `${item.repo}.git`)),
      });
      await Promise.all(built.hostDirs.map((d) => io.mkdir(d)));
      if (stop?.aborted) {
        return;
      }
      const jit = (await io.postJson(
        token,
        `/repos/${item.repo}/actions/runners/generate-jitconfig`,
        { name, runner_group_id: 1, labels: item.rc.labels, work_folder: '_work' },
      )) as { encoded_jit_config: string };
      if (!jit.encoded_jit_config) {
        throw new Error('Missing JIT configuration');
      }
      if (stop?.aborted) {
        return;
      }
      console.log(`runners: slot ${slot} launching ${item.repo} job=${item.job.id} (${name})`);
      const extraEnv = nxToken ? { NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN: nxToken } : {};
      activeSlots.set(slot, {
        name,
        repo: item.repo,
        done: runInSlot(slot, built.args, jit.encoded_jit_config, extraEnv, failed),
      });
    } catch {
      failed();
      // A broken repo or failed registration must not strand the other slots.
      console.error(`runners: setup failed for ${item.repo} job=${item.job.id} slot=${slot}`);
    }
  }

  async function dispatch(config: RunnersConfig, token: string, stop?: AbortSignal) {
    const candidates = await listQueued(config, token, stop);
    // Reserve distinct slots from one snapshot. A slot freed during registration
    // wakes a fresh poll, never an assignment from this stale queue.
    const free = globalThis.Array.from({ length: config.max_slots }, (_, i) => i).filter(
      (i) => !activeSlots.has(i),
    );
    const now = io.now();
    const batch = candidates
      .filter((item) => (retryAfter.get(item.repo) ?? 0) <= now)
      .slice(0, free.length);
    if (!batch.length || stop?.aborted) {
      return;
    }
    const nxToken =
      config.nx_cache_url && config.nx_cache_token_file
        ? io.readPrivate(config.nx_cache_token_file).trim()
        : '';
    // All launches for a repo wait on the same cleanup. An offline runner may
    // have just registered and still be booting.
    const prefix = `spark-ci-${io.hostname()}-`;
    const cleanups = new Map<string, Promise<void>>();
    await Promise.all(
      batch.map((item, i) => {
        const slot = free[i];
        if (slot === undefined) {
          throw new Error('No slot reserved for the runner');
        }
        const cleanup = cleanups.get(item.repo) ?? pruneOffline(item.repo, token, prefix);
        cleanups.set(item.repo, cleanup);
        return start(slot, item, config, token, nxToken, cleanup, stop);
      }),
    );
  }

  async function poll(config: RunnersConfig, token: string, stop?: AbortSignal) {
    if (polling) {
      return polling;
    }
    try {
      polling = dispatch(config, token, stop);
      await polling;
    } finally {
      polling = undefined;
    }
  }

  const idle = () => Promise.all([...activeSlots.values()].map((s) => s.done));

  async function serve(config: RunnersConfig, token: () => string, stop: AbortSignal) {
    const interval = config.poll_seconds * 1000;
    while (!stop.aborted) {
      released = new AbortController();
      const started = io.now();
      if (activeSlots.size < config.max_slots) {
        try {
          await poll(config, token(), stop);
        } catch {
          console.error(
            'runners poll failed: check the local GitHub login and cache configuration',
          );
        }
      }
      // Count discovery and registration toward the interval. Even an exit
      // during a poll wakes us. Coalesce bursts and bound retries on crashes.
      const left = interval - (io.now() - started);
      if (left > 0 && !released.signal.aborted && !stop.aborted) {
        await io.wait(left, AbortSignal.any([stop, released.signal]));
      }
      const cooldown = Math.min(2000, interval) - (io.now() - started);
      if (cooldown > 0 && !stop.aborted) {
        await io.wait(cooldown, stop);
      }
    }
    await idle();
  }

  return { poll, serve, activeCount: () => activeSlots.size, idle };
}

/** CLI entrypoint for `local-ci runners`. */
export async function runRunnersCli(args: ReadonlyArray<string>) {
  const at = args.indexOf('--config');
  const config = loadRunnersConfig(at === -1 ? undefined : args[at + 1]);
  const pool = createRunnerPool();
  const stop = new AbortController();
  process.once('SIGINT', () => stop.abort());
  process.once('SIGTERM', () => stop.abort());
  console.log(
    `runners watching ${Object.keys(config.repos).join(', ')} (max_slots=${config.max_slots}, poll=${config.poll_seconds}s)`,
  );
  await pool.serve(config, Github.readToken, stop.signal);
}
