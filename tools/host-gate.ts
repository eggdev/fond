import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import { availableParallelism, homedir, loadavg } from 'node:os';
import path from 'node:path';

type Env = Record<string, string | undefined>;

export type HostSlotOptions = {
  dir?: string;
  env?: Env;
  log?: (line: string) => void;
  pollMs?: number;
  wait?: (ms: number) => Promise<void>;
};

export type LocalCacheOptions = {
  tokenFile?: string;
  url?: string;
  probe?: (url: string) => Promise<boolean>;
};

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function tryAcquireOnce(file: string): boolean {
  try {
    const fd = openSync(file, 'wx');
    try {
      writeSync(fd, `${process.pid}\n`);
    } finally {
      closeSync(fd);
    }
    return true;
  } catch {
    return false;
  }
}

function tryAcquireSlot(file: string): boolean {
  try {
    const fd = openSync(file, 'wx');
    try {
      writeSync(fd, `${process.pid}\n`);
    } finally {
      closeSync(fd);
    }
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
      throw error;
    }
    try {
      const pid = Number(readFileSync(file, 'utf-8').trim());
      if (!isPidAlive(pid)) {
        unlinkSync(file);
        return tryAcquireOnce(file);
      }
    } catch {
      return tryAcquireOnce(file);
    }
    return false;
  }
}

function removeFile(file: string) {
  try {
    unlinkSync(file);
  } catch {
    // Already removed by cleanup or signal handler.
  }
}

/**
 * Serializes heavy local commands on the host via PID-checked lockfiles.
 * Bypassed inside GitHub Actions or when `CLUTCH_HOST_GATE=off`.
 */
export async function withHostSlot<T>(
  name: string,
  maxSlots: number,
  fn: () => Promise<T>,
  options: HostSlotOptions = {},
): Promise<T> {
  const env = options.env ?? process.env;
  if (env['GITHUB_ACTIONS'] === 'true' || env['CLUTCH_HOST_GATE'] === 'off' || maxSlots < 1) {
    return fn();
  }
  const dir = options.dir ?? path.join(homedir(), '.cache/clutch-host-gate');
  mkdirSync(dir, { recursive: true });
  const log = options.log ?? console.log;
  const pollMs = options.pollMs ?? 500;
  const wait = options.wait ?? ((ms) => Bun.sleep(ms));

  let acquired: string | null = null;
  let announced = false;
  while (acquired === null) {
    for (let slot = 0; slot < maxSlots; slot += 1) {
      const candidate = path.join(dir, `${name}-${slot}.lock`);
      if (tryAcquireSlot(candidate)) {
        acquired = candidate;
        break;
      }
    }
    if (acquired === null) {
      if (!announced) {
        log(`Waiting for host ${name} slot (${maxSlots} active)...`);
        announced = true;
      }
      await wait(pollMs);
    }
  }

  const cleanup = () => {
    if (acquired) {
      removeFile(acquired);
    }
  };
  process.once('SIGINT', cleanup);
  process.once('SIGTERM', cleanup);
  try {
    return await fn();
  } finally {
    process.off('SIGINT', cleanup);
    process.off('SIGTERM', cleanup);
    cleanup();
  }
}

/** Scales Nx parallelism down under elevated 1-minute host load average (floor 2). */
export function loadAdjustedParallel(
  baseParallel: number,
  cores = availableParallelism(),
  load1m = loadavg()[0] ?? 0,
  env: Env = process.env,
): number {
  if (env['GITHUB_ACTIONS'] === 'true' || env['CLUTCH_HOST_GATE'] === 'off') {
    return baseParallel;
  }
  if (load1m >= cores) {
    return Math.max(2, Math.floor(baseParallel / 3));
  }
  if (load1m >= cores * 0.6) {
    return Math.max(2, Math.floor(baseParallel / 2));
  }
  return baseParallel;
}

/** Limit local journeys on busy hosts. A GitHub runner shares its host's load average. */
export function journeyWorkerEnv(
  env: Env = process.env,
  cores = availableParallelism(),
  load1m = loadavg()[0] ?? 0,
): Record<string, string> {
  if (env['GITHUB_ACTIONS'] === 'true' || env['CLUTCH_HOST_GATE'] === 'off') {
    return {};
  }
  return !env['JOURNEY_WORKERS'] && load1m > cores * 0.5 ? { JOURNEY_WORKERS: '1' } : {};
}

async function defaultProbe(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(250) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Returns local `nx-cache` env vars if not already set, token file exists,
 * and the daemon responds healthy on `/health`. Falls back cleanly to `{}`.
 */
export async function localNxCacheEnv(
  env: Env = process.env,
  options: LocalCacheOptions = {},
): Promise<Record<string, string>> {
  if (env['NX_SELF_HOSTED_REMOTE_CACHE_SERVER'] || env['CLUTCH_LOCAL_NX_CACHE'] === 'off') {
    return {};
  }
  const tokenFile = options.tokenFile ?? path.join(homedir(), '.config/nx-cache/token');
  if (!existsSync(tokenFile)) {
    return {};
  }
  const token = readFileSync(tokenFile, 'utf-8').trim();
  if (!token) {
    return {};
  }
  const url = options.url ?? 'http://127.0.0.1:4190';
  const ok = await (options.probe ?? defaultProbe)(url);
  return ok
    ? { NX_SELF_HOSTED_REMOTE_CACHE_SERVER: url, NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN: token }
    : {};
}
