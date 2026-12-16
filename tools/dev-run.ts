import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import * as DevLock from '@tools/dev-lock';
import * as DevProxy from '@tools/dev-proxy';
import { reconcileServe } from '@tools/dev-serve';
import type { Route } from '@tools/dev-serve';

/** The record of a run that started servers, so `--stop` finds that run and only that run. */
export const runRecordPath = (root: string) => path.join(root, '.data/dev-run.json');

type OwnedProcess = { readonly started: string; readonly command: string };

type RunRecord = {
  readonly routes?: { file: string; entries: Route[] };
  readonly pid: number;
  readonly children: ReadonlyArray<number>;
  readonly identities?: Record<string, string>;
  readonly descendants?: Record<string, OwnedProcess>;
};

function readRunRecord(root: string): RunRecord {
  return existsSync(runRecordPath(root))
    ? JSON.parse(readFileSync(runRecordPath(root), 'utf-8'))
    : { pid: process.pid, children: [] };
}

function registry(root: string) {
  const git = Bun.spawnSync(['git', '-C', root, 'rev-parse', '--git-common-dir']);
  return git.exitCode === 0
    ? path.resolve(root, git.stdout.toString().trim(), 'dev-runs')
    : path.join(root, '.data/dev-runs');
}

function retainedPath(root: string, directory = registry(root)) {
  return path.join(directory, `${createHash('sha256').update(root).digest('hex')}.json`);
}

export function saveRunRecord(root: string, record: RunRecord) {
  const file = runRecordPath(root);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(record));
  const retained = retainedPath(root);
  mkdirSync(path.dirname(retained), { recursive: true });
  const temp = `${retained}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify({ root, record }));
  renameSync(temp, retained);
}

/** Retained records live in the common Git directory, outside disposable worktrees. */
export function sweepRuns(root: string): string[] {
  const directory = registry(root);
  const removed: string[] = [];
  for (const name of existsSync(directory) ? readdirSync(directory) : []) {
    if (!name.endsWith('.json')) {
      continue;
    }
    const file = path.join(directory, name);
    const saved = JSON.parse(readFileSync(file, 'utf-8')) as { root: string; record: RunRecord };
    if (existsSync(saved.root)) {
      continue;
    }
    reconcileServe(saved.record.routes?.entries ?? []);
    if (saved.record.routes && existsSync(saved.record.routes.file)) {
      const { file: routesFile, entries } = saved.record.routes;
      const lock = path.join(path.dirname(routesFile), 'routes.lock');
      // Use portless's directory lock; contention keeps the receipt for a later sweep.
      mkdirSync(lock);
      try {
        const routes = JSON.parse(readFileSync(routesFile, 'utf-8')) as Route[];
        const kept = routes.filter(
          (route) =>
            !entries.some(
              (owned) =>
                owned.hostname === route.hostname &&
                owned.port === route.port &&
                owned.pid === route.pid &&
                owned.registeredAt === route.registeredAt,
            ),
        );
        writeFileSync(routesFile, JSON.stringify(kept, null, 2));
      } finally {
        rmdirSync(lock);
      }
    }
    unlinkSync(file);
    removed.push(saved.root);
  }
  return removed;
}

function identity(pid: number): string {
  const run = Bun.spawnSync(['ps', '-p', String(pid), '-o', 'stat=,lstart=']);
  if (run.exitCode !== 0) {
    return '';
  }
  const text = run.stdout.toString().trim();
  const split = text.search(/\s/u);
  if (split === -1) {
    return '';
  }
  const stat = text.slice(0, split);
  if (stat.startsWith('Z')) {
    return '';
  }
  return text.slice(split).trim();
}

/** The command line of `pid`, or an empty string when no process has it. */
function commandOf(pid: number): string {
  const run = Bun.spawnSync(['ps', '-p', String(pid), '-o', 'command='], { stdout: 'pipe' });
  return run.exitCode === 0 ? run.stdout.toString().trim() : '';
}

function descendants(parents: ReadonlyArray<number>): Record<string, OwnedProcess> {
  const table = Bun.spawnSync(['ps', '-axo', 'pid=,ppid=']);
  if (table.exitCode !== 0) {
    throw new Error('Could not inspect dev process descendants.');
  }
  const rows = table.stdout
    .toString()
    .trim()
    .split('\n')
    .map((line) => line.trim().split(/\s+/u).map(Number));
  const found = new Set(parents);
  for (let size = -1; size !== found.size;) {
    ({ size } = found);
    for (const [pid, parent] of rows) {
      if (pid && parent && found.has(parent)) {
        found.add(pid);
      }
    }
  }
  return Object.fromEntries(
    [...found]
      .filter((pid) => !parents.includes(pid))
      .map((pid) => [pid, { started: identity(pid), command: commandOf(pid) }]),
  );
}

function matches(pid: number, saved: OwnedProcess) {
  return (
    saved.started !== '' &&
    saved.command !== '' &&
    identity(pid) === saved.started &&
    commandOf(pid) === saved.command
  );
}

function ownedRoutes(
  pids: number[],
  previous: RunRecord['routes'],
  stateDir = DevProxy.portlessStateDir(),
) {
  const file = path.join(stateDir, 'routes.json');
  const routes: Route[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf-8')) : [];
  return {
    file,
    entries: [
      ...new Map(
        [
          ...(previous?.file === file ? previous.entries : []),
          ...routes.filter((route) => pids.includes(route.pid)),
        ].map((route) => [`${route.hostname}:${route.pid}:${route.registeredAt}`, route]),
      ).values(),
    ],
  };
}

export function writeRunRecord(
  root: string,
  children: ReadonlyArray<Bun.Subprocess>,
  options: { readonly portlessStateDir?: string } = {},
) {
  const previous = readRunRecord(root);
  const active = children.filter((child) => child.exitCode === null);
  saveRunRecord(root, {
    ...previous,
    routes: ownedRoutes(
      active.map((child) => child.pid),
      previous.routes,
      options.portlessStateDir,
    ),
    descendants: { ...previous.descendants, ...descendants(active.map((child) => child.pid)) },
    children: [...new Set([...previous.children, ...active.map((child) => child.pid)])],
    identities: {
      ...previous.identities,
      ...Object.fromEntries(active.map((child) => [child.pid, identity(child.pid)])),
    },
  });
}

function removeRunRecord(root: string) {
  DevLock.unlinkIfPresent(runRecordPath(root));
  DevLock.unlinkIfPresent(retainedPath(root));
}

/** Reconcile a finished run with the lock already held, including startup failures. */
export function finishOwnedRun(root: string, children: ReadonlyArray<Bun.Subprocess>) {
  const record = readRunRecord(root);
  const finished = new Set(children.map((child) => child.pid));
  const remaining = record.children.filter((pid) => !finished.has(pid) && DevLock.isAlive(pid));
  const survivors = Object.fromEntries(
    Object.entries(record.descendants ?? {}).filter(([pid, saved]) => matches(Number(pid), saved)),
  );
  const entries = record.routes?.entries ?? [];
  const remainingTree = remaining.length > 0 ? descendants(remaining) : {};
  const hasOrphans = Object.keys(survivors).some((pid) => !(pid in remainingTree));
  // Keep the routes of orphaned apps so --stop can recover them.
  const done = (route: Route) => !hasOrphans && !remaining.includes(route.pid);
  reconcileServe(entries.filter(done));
  if (remaining.length > 0 || hasOrphans) {
    saveRunRecord(root, {
      ...record,
      children: remaining,
      descendants: survivors,
      ...(record.routes
        ? { routes: { ...record.routes, entries: entries.filter((route) => !done(route)) } }
        : {}),
    });
  } else {
    removeRunRecord(root);
  }
}

export async function finishRun(root: string, children: ReadonlyArray<Bun.Subprocess>) {
  const release = await DevLock.acquireLock(path.join(root, '.data/dev.lock'));
  try {
    finishOwnedRun(root, children);
  } finally {
    release();
  }
}

function signal(pid: number, value: NodeJS.Signals) {
  try {
    process.kill(pid, value);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
      throw error;
    }
  }
}

export async function stopOwnedChild(child: Bun.Subprocess, timeoutMs = 10_000) {
  const tracked = descendants([child.pid]);
  child.kill('SIGINT');
  const timeout = Symbol('timeout');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<typeof timeout>((resolve) => {
    timer = setTimeout(() => resolve(timeout), timeoutMs);
  });
  const result = await Promise.race([child.exited, limit]);
  clearTimeout(timer);
  if (result === timeout) {
    child.kill('SIGKILL');
    for (const [pid, saved] of Object.entries(tracked)) {
      if (matches(Number(pid), saved)) {
        signal(Number(pid), 'SIGKILL');
      }
    }
    await child.exited;
  }
}

/** Sends SIGKILL to any remaining owned servers and waits briefly for them to exit. */
async function killSurvivors(servers: () => number[], timeoutMs: number) {
  const survivors = servers();
  if (survivors.length === 0) {
    return;
  }
  for (const pid of survivors) {
    signal(pid, 'SIGKILL');
  }
  const killUntil = Date.now() + Math.min(timeoutMs, 2000);
  while (Date.now() < killUntil && servers().length > 0) {
    await Bun.sleep(50);
  }
}

/**
 * Stops every owned server in the merged record, then kills any survivor after
 * `timeoutMs`. Both the checkout path and recorded process start time must
 * match before a signal. Older records use the checkout path alone.
 */
export async function stopRun(
  root: string,
  { timeoutMs = 10_000, identify = commandOf } = {},
): Promise<boolean> {
  const file = runRecordPath(root);
  if (!existsSync(file)) {
    return false;
  }
  const record = JSON.parse(readFileSync(file, 'utf-8')) as RunRecord;
  const ours = (pid: number, marker: string) => identify(pid).includes(marker);
  const runner = !record.identities && ours(record.pid, `${root}/tools/dev.ts`);
  let tracked = { ...record.descendants };
  const servers = () => {
    const supervisors = record.children.filter((pid) => {
      const saved = record.identities?.[String(pid)];
      return (!saved || identity(pid) === saved) && ours(pid, `${root}/node_modules/.bin/portless`);
    });
    const verified = Object.entries(tracked)
      .filter(([pid, saved]) => matches(Number(pid), saved))
      .map(([pid]) => Number(pid));
    tracked = { ...tracked, ...descendants([...supervisors, ...verified]) };
    return [
      ...new Set([
        ...supervisors,
        ...Object.entries(tracked)
          .filter(([pid, saved]) => matches(Number(pid), saved))
          .map(([pid]) => Number(pid)),
      ]),
    ];
  };
  const hadProcesses = runner || servers().length > 0;
  if (runner) {
    signal(record.pid, 'SIGTERM');
  }
  const targets = servers();
  saveRunRecord(root, { ...record, descendants: tracked });
  const until = Date.now() + timeoutMs;
  // Supervisors are first. Give each portless process time to remove its own
  // Serve registration before another supervisor edits the same Serve config.
  for (const pid of targets) {
    if (servers().includes(pid)) {
      signal(pid, 'SIGTERM');
      while (Date.now() < until && servers().includes(pid)) {
        await Bun.sleep(100);
      }
    }
  }
  while (
    Date.now() < until &&
    ((!record.identities && ours(record.pid, `${root}/tools/dev.ts`)) || servers().length > 0)
  ) {
    await Bun.sleep(100);
  }
  await killSurvivors(servers, timeoutMs);
  reconcileServe(record.routes?.entries ?? []);
  removeRunRecord(root);
  return hadProcesses;
}
