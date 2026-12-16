import { rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as DeployLock from '@tools/deploy-lock';
import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import * as GithubCommand from '@tools/github/command';
import * as Github from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import * as NeedsOwner from '@tools/github/needs-owner';
import * as Publish from '@tools/release/publish';
import type { Context } from '@tools/sprig/context';
import * as SprigContext from '@tools/sprig/context';
import * as Promote from '@tools/sprig/promote';

/**
 * `bun run sprig tick | watch [--interval 30s] [--for 1h] | status`: the
 * Sprig promoter. `tick` takes one step, under a machine lock, so two ticks
 * never overlap. `watch` runs a tick at each interval, outlives a failed
 * tick, and with `--for` stops between two ticks once that time has passed.
 * tools/sprig/sprig.service runs `watch` from a clean clone. `status` reads
 * the range and changes nothing on GitHub. See
 * docs/contributing/operations/sprig.md.
 */
export const usage = 'Usage: bun run sprig tick | watch [--interval 30s] [--for 1h] | status';

const root = path.resolve(import.meta.dir, '../..');

/** The local CI binary that apps/local-ci installs. */
const localCiBin = path.join(homedir(), '.local/share/local-ci/local-ci');

/** The real commands of a tick, from the clone at `root`. */
export async function liveContext(log: (line: string) => void): Promise<Context> {
  const run = GithubCommand.retrying;
  const repo = await Github.must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  return {
    run,
    root,
    repo,
    trunk: await Github.defaultBranch(run),
    login: await AutoMergeChecks.ciLogin(run),
    clock: Github.realClock,
    log,
    localCi: (sha, jobs) => run([localCiBin, 'test', repo, sha, ...jobs]),
    release: (sha) => Publish.release({ root, expect: sha, log }),
    deploy: async (sha) => {
      const { deploy, spawnRun } = await import('@tools/deploy');
      return deploy(root, spawnRun, sha, log);
    },
    ask: async (title, body) => {
      const file = path.join(tmpdir(), `sprig-ask-${process.pid}-${Date.now()}.md`);
      await writeFile(file, body);
      try {
        await NeedsOwner.ask(run, title, file);
      } finally {
        await rm(file, { force: true });
      }
    },
  };
}

/** One tick under the machine's Sprig lock of the repository. */
export async function lockedTick(context: Context): Promise<boolean> {
  const unlock = await DeployLock.lock(DeployLock.stateDir(context.repo), context.log, 'sprig');
  try {
    return await Promote.tick(context);
  } finally {
    await unlock();
  }
}

/**
 * Runs a tick every `interval` milliseconds, for `span` milliseconds or
 * forever. When `maxInterval` is set, consecutive `false` (idle) ticks
 * back off exponentially up to `maxInterval` and reset on activity or errors.
 */
export async function watch(
  step: (() => Promise<boolean>) | (() => Promise<void>),
  options: {
    interval: number;
    maxInterval?: number;
    clock: Clock;
    log: (line: string) => void;
    span?: number;
    /** Stops the loop after the running tick. */
    stop?: AbortSignal;
  },
) {
  const maxInterval = Math.max(options.interval, options.maxInterval ?? options.interval);
  let idleTicks = 0;
  const end = options.span === undefined ? Infinity : options.clock.now() + options.span;
  while (options.clock.now() < end && !options.stop?.aborted) {
    let active = true;
    try {
      active = (await step()) !== false;
    } catch (error) {
      options.log(`The tick failed: ${SprigContext.reason(error)}`);
    }
    if (options.stop?.aborted) {
      return;
    }
    const delay = active
      ? options.interval
      : Math.min(maxInterval, options.interval * 2 ** idleTicks);
    idleTicks = active ? 0 : idleTicks + 1;
    await options.clock.sleep(delay);
  }
}

/**
 * Runs `watch` with a SIGTERM that waits for the running tick, so that
 * `systemctl stop` never cuts a revert, a release or a deploy short.
 */
async function watchUntilStopped(context: Context, timing: { interval: number; span?: number }) {
  const stop = new AbortController();
  let busy = false;
  process.on('SIGTERM', () => {
    if (!busy) {
      process.exit(0);
    }
    stop.abort();
    context.log('Sprig stops after the running tick.');
  });
  const step = async () => {
    busy = true;
    try {
      return await lockedTick(context);
    } finally {
      busy = false;
    }
  };
  await watch(step, {
    ...timing,
    maxInterval: Math.max(timing.interval, 300_000),
    clock: Github.realClock,
    log: context.log,
    stop: stop.signal,
  });
}

/** Runs `bun run sprig <command>`. Returns the exit code. */
export async function runSprig(args: string[], log: (line: string) => void = console.log) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { interval: { type: 'string', default: '30s' }, for: { type: 'string' } },
  });
  const [command, ...rest] = positionals;
  if (rest.length > 0 || !command || !['tick', 'watch', 'status'].includes(command)) {
    throw new Error(usage);
  }
  const context = await liveContext(log);
  if (command === 'tick') {
    await lockedTick(context);
  } else if (command === 'watch') {
    const interval = Github.duration(values.interval);
    log(`Sprig watches ${context.repo} every ${values.interval}.`);
    const span = values.for === undefined ? {} : { span: Github.duration(values.for) };
    await watchUntilStopped(context, { interval, ...span });
  } else {
    for (const line of await Promote.status(context)) {
      log(line);
    }
  }
  return 0;
}

if (import.meta.main) {
  try {
    process.exitCode = await runSprig(process.argv.slice(2));
  } catch (error) {
    console.error(SprigContext.reason(error));
    process.exitCode = 1;
  }
}
