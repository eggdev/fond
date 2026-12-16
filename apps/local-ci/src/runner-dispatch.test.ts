import { expect, test } from 'bun:test';

import * as ConsoleGuard from '@tools/testing/console-guard';

import * as Runners from '@/runners';
import type { RunnersConfig, RunnersIo } from '@/runners';

const repo = 'fixture/web';
const labels = ['self-hosted', 'web'];
const config: RunnersConfig = {
  poll_seconds: 10,
  max_slots: 2,
  defaults: { cpus: 4, memory: '12g', shm_size: '2g' },
  repos: { [repo]: { labels, image: 'web', sticky_caches: false } },
};

/** All external calls are fixtures. The test controls when a runner exits. */
function fixture(overrides: Partial<RunnersIo> = {}) {
  const log = {
    now: 100_000,
    discoveries: 0,
    cleanups: 0,
    deleted: [] as string[],
    offline: [] as string[],
    starts: [] as string[],
    jobs: ['queued', 'queued', 'queued'],
  };
  const exits: ((code: number) => void)[] = [];
  const pool = Runners.createRunnerPool({
    hostname: () => 'box',
    now: () => log.now,
    exists: () => false,
    mkdir: () => Promise.resolve(),
    del(_, route) {
      log.deleted.push(route);
      return Promise.resolve();
    },
    fetchJson(_, route) {
      if (route.includes('/runners?')) {
        log.cleanups += 1;
        const runners = log.offline.map((name, id) => ({ id, name, status: 'offline' }));
        return Promise.resolve({ status: 200, data: { runners } });
      }
      if (route.includes('/jobs?')) {
        const jobs = log.jobs.map((status, id) => ({ id, labels, status }));
        return Promise.resolve({ status: 200, data: { jobs } });
      }
      log.discoveries += 1;
      return Promise.resolve({
        status: 200,
        data: { workflow_runs: [{ id: 1, event: 'pull_request', status: 'in_progress' }] },
      });
    },
    postJson: () => Promise.resolve({ encoded_jit_config: 'fake' }),
    spawnRunner(args) {
      log.starts.push(args[args.indexOf('--name') + 1] ?? '');
      return new Promise<number>((resolve) => {
        exits.push(resolve);
      });
    },
    ...overrides,
  });
  function release() {
    for (const exit of exits) {
      exit(0);
    }
  }
  return { log, pool, exits, release };
}

test('two polls share one bounded registration batch and one cleanup per repo', async () => {
  const registered = Promise.withResolvers<null>();
  const resume = Promise.withResolvers<null>();
  let posts = 0;
  const { pool, log, release } = fixture({
    async postJson() {
      posts += 1;
      if (posts === 2) {
        registered.resolve(null);
      }
      await resume.promise;
      return { encoded_jit_config: 'fake' };
    },
  });
  const first = pool.poll(config, '');
  const second = pool.poll(config, '');
  await registered.promise;
  expect(log.cleanups).toBe(1);
  expect(log.discoveries).toBe(1);
  expect(log.starts).toEqual([]);
  resume.resolve(null);
  await Promise.all([first, second]);
  expect(posts).toBe(2);
  expect(log.starts.toSorted()).toEqual(['spark-ci-box-0-100', 'spark-ci-box-1-100']);
  expect(pool.activeCount()).toBe(2);
  release();
  await pool.idle();
});

test('a failed registration or synchronous Docker failure leaves the slot reusable', async () => {
  let posts = 0;
  let starts = 0;
  ConsoleGuard.allowConsole('error', 'runners: setup failed for fixture/web job=0 slot=0');
  ConsoleGuard.allowConsole('error', 'runners: slot 1 could not start Docker');
  const { pool, log } = fixture({
    postJson() {
      posts += 1;
      if (posts === 1) {
        throw new Error('failed JIT');
      }
      return Promise.resolve({ encoded_jit_config: 'fake' });
    },
    spawnRunner() {
      starts += 1;
      if (starts === 1) {
        throw new Error('Docker offline');
      }
      return Promise.resolve(0);
    },
  });
  await pool.poll(config, '');
  await pool.idle();
  expect(posts).toBe(2);
  expect(starts).toBe(1);
  expect(pool.activeCount()).toBe(0);
  log.now += 10_000;
  await pool.poll(config, '');
  expect(posts).toBe(2);
  log.now += 10_000;
  await pool.poll(config, '');
  await pool.idle();
  expect(starts).toBe(3);
  expect(pool.activeCount()).toBe(0);
});

test('a release coalesces early exits, refreshes demand, and does not wait ten seconds', async () => {
  const stop = new AbortController();
  const waits: number[] = [];
  const { pool, log, release } = fixture({
    async wait(ms, signal) {
      waits.push(ms);
      if (waits.length === 1) {
        log.now += 500;
        log.jobs = ['completed', 'completed', 'queued'];
        release();
        await pool.idle();
        expect(signal.aborted).toBe(true);
      } else if (waits.length === 2) {
        log.now += ms;
      } else {
        stop.abort();
        release();
      }
    },
  });
  await pool.serve(config, () => '', stop.signal);
  expect(waits).toEqual([10_000, 1500, 10_000]);
  expect(log.discoveries).toBe(2);
  expect(log.starts).toHaveLength(3);
  expect(log.starts[2]).toBe('spark-ci-box-0-102');
  expect(pool.activeCount()).toBe(0);
});

test('time spent registering counts towards the interval, and a full pool avoids more reads', async () => {
  const stop = new AbortController();
  const waits: number[] = [];
  const { pool, log, release } = fixture({
    postJson() {
      log.now += 250;
      return Promise.resolve({ encoded_jit_config: 'fake' });
    },
    wait(ms) {
      waits.push(ms);
      log.now += ms;
      if (waits.length === 2) {
        stop.abort();
        release();
      }
      return Promise.resolve();
    },
  });
  await pool.serve(config, () => '', stop.signal);
  expect(waits).toEqual([9500, 10_000]);
  expect(log.discoveries).toBe(1);
  expect(pool.activeCount()).toBe(0);
});

test('cleanup leaves booting runners and other hosts alone', async () => {
  const { pool, log, release } = fixture();
  log.jobs = ['queued'];
  await pool.poll(config, '');
  log.offline = [...log.starts, 'spark-ci-other-1-20', 'spark-ci-box-0-20'];
  log.now += 61_000;
  log.jobs.push('queued');
  await pool.poll(config, '');
  expect(log.deleted).toEqual(['/repos/fixture/web/actions/runners/2']);
  expect(pool.activeCount()).toBe(2);
  release();
  await pool.idle();
});

test('shutdown during registration never starts a late container', async () => {
  const stop = new AbortController();
  const { pool, log } = fixture({
    postJson() {
      stop.abort();
      return Promise.resolve({ encoded_jit_config: 'fake' });
    },
  });
  await pool.serve(config, () => '', stop.signal);
  expect(log.discoveries).toBe(1);
  expect(log.starts).toEqual([]);
  expect(pool.activeCount()).toBe(0);
});

test('a broken image backs off across wakeups and cannot occupy every slot again', async () => {
  const both = {
    ...config,
    repos: { ...config.repos, 'fixture/other': { image: 'other', labels, sticky_caches: false } },
  };
  const jobs: string[] = [];
  const { pool, log } = fixture({
    spawnRunner(args) {
      const image = args.at(-1) ?? '';
      jobs.push(image);
      return Promise.resolve(image === 'web' ? 125 : 0);
    },
  });
  await pool.poll(both, '');
  await pool.idle();
  expect(jobs).toEqual(['web', 'web']);
  for (const seconds of [2, 10, 19, 20]) {
    log.now = 100_000 + seconds * 1000;
    await pool.poll(both, '');
    await pool.idle();
    const expected = seconds === 20 ? 'web' : 'other';
    expect(jobs.slice(-2)).toEqual([expected, expected]);
  }
});

test('a stop during discovery suppresses all subsequent job requests', async () => {
  const stop = new AbortController();
  const requests: string[] = [];
  const { pool, log } = fixture({
    fetchJson(_, route) {
      requests.push(route);
      stop.abort();
      return Promise.resolve({
        status: 200,
        data: { workflow_runs: [{ id: 1, status: 'queued' }] },
      });
    },
  });
  await pool.serve(config, () => '', stop.signal);
  expect(requests).toHaveLength(1);
  expect(log.starts).toEqual([]);
});
