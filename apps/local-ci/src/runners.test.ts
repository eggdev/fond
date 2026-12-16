import { expect, test } from 'bun:test';

import type { RunnersConfig } from '@/runners';
import * as Runners from '@/runners';

const t = (s: string) => `2026-12-11T00:${s}Z`;
const cLab = ['self-hosted', 'linux', 'ARM64', 'clutch-ci'];
const nLab = ['self-hosted', 'linux', 'ARM64', 'neighborhood-ci'];
const mkRun = (id: number, event: string, status: string, s: string) => ({
  id,
  event,
  status,
  created_at: t(s),
});
const mkJob = (id: number, labels: string[], s: string) => ({
  id,
  status: 'queued',
  labels,
  created_at: t(s),
});

const baseConfig: RunnersConfig = {
  poll_seconds: 10,
  max_slots: 2,
  docker_network: 'spark-ci-net',
  nx_cache_url: 'http://nx-cache:4190',
  nx_cache_token_file: '/tmp/nx-token',
  cache_base: '/tmp/lci-cache',
  defaults: { cpus: 4, memory: '12g', shm_size: '2g' },
  repos: {
    'eggdev/clutch': { image: 'clutch-runner:current', labels: [...cLab, 'spark-ci'] },
    'eggdev/neighborhood': {
      image: 'neighborhood-runner:current',
      labels: nLab,
      cpus: 6,
      memory: '16g',
    },
  },
};

test('shared pool caps slots across repos, prioritizes push over PR, passes JIT on stdin & token in env', async () => {
  const launched: { args: string[]; stdin: string; env: globalThis.Record<string, string> }[] = [];
  const releases: (() => void)[] = [];
  const completedRuns = new Set<number>();
  let etagVersion = 0;
  let time = 1_000_000;
  let etagHits = 0;

  const pool = Runners.createRunnerPool({
    now: () => time,
    hostname: () => 'spark',
    mkdir: () => Promise.resolve(),
    exists: (p) => p.endsWith('eggdev/clutch.git'),
    readPrivate: () => 'cache-secret\n',
    del: () => Promise.resolve(),
    fetchJson(_token, route, etag) {
      if (route.endsWith('/actions/runners?per_page=100')) {
        return Promise.resolve({ status: 200, data: { runners: [] } });
      }
      if (route === '/repos/eggdev/clutch/actions/runs?per_page=30') {
        const tag = `"c-${etagVersion}"`;
        if (etag === tag) {
          etagHits += 1;
          return Promise.resolve({ status: 304, etag });
        }
        const pushStatus = completedRuns.has(102) ? 'completed' : 'queued';
        return Promise.resolve({
          status: 200,
          etag: tag,
          data: {
            workflow_runs: [
              mkRun(101, 'pull_request', 'queued', '00:00'),
              mkRun(102, 'push', pushStatus, '01:00'),
            ],
          },
        });
      }
      const routes: globalThis.Record<string, { etag?: string; data: unknown }> = {
        'neighborhood/actions/runs?per_page=30': {
          etag: '"n-0"',
          data: { workflow_runs: [mkRun(201, 'pull_request', 'queued', '00:30')] },
        },
        'clutch/actions/runs/101/jobs?filter=latest&per_page=100': {
          data: { jobs: [mkJob(1001, cLab, '00:00'), mkJob(1002, ['ubuntu-24.04'], '00:01')] },
        },
        'clutch/actions/runs/102/jobs?filter=latest&per_page=100': {
          data: { jobs: [mkJob(1003, cLab, '01:00')] },
        },
        'neighborhood/actions/runs/201/jobs?filter=latest&per_page=100': {
          data: { jobs: [mkJob(2001, nLab, '00:30')] },
        },
      };
      const hit = routes[route.replace('/repos/eggdev/', '')];
      if (!hit) {
        throw new Error(`Unexpected GET ${route}`);
      }
      return Promise.resolve({ status: 200, ...hit });
    },
    postJson: (_token, route, body) =>
      Promise.resolve({
        encoded_jit_config: `jit-for-${route.split('/')[3]}-${(body as { name: string }).name}`,
      }),
    spawnRunner(args, stdin, env) {
      launched.push({ args, stdin, env });
      return new Promise<number>((resolve) => {
        releases.push(() => resolve(0));
      });
    },
  });

  await pool.poll(baseConfig, 'gh-tok');
  expect(pool.activeCount()).toBe(2);
  expect(launched).toHaveLength(2);
  expect(launched[0]?.stdin.trim()).toStartWith('jit-for-clutch-spark-ci-spark-0-');
  expect(launched[1]?.stdin.trim()).toStartWith('jit-for-clutch-spark-ci-spark-1-');
  expect(launched[0]?.args.join(' ')).not.toContain('cache-secret');
  expect(launched[0]?.env).toEqual({ NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN: 'cache-secret' });
  expect(launched[0]?.args).toContain('spark-ci-net');
  expect(launched[0]?.args).toContain('type=volume,dst=/var/lib/docker');
  expect(launched[0]?.args.some((a) => a.includes('mirrors/eggdev/clutch.git'))).toBe(true);
  expect(launched[0]?.args.some((a) => a.endsWith('/sticky/eggdev__clutch/nx'))).toBe(false);

  completedRuns.add(102);
  etagVersion += 1;
  releases[0]?.();
  await Promise.resolve();
  await Promise.resolve();
  time += 10_000;
  await pool.poll(baseConfig, 'gh-tok');
  await pool.poll(baseConfig, 'gh-tok');
  expect(etagHits).toBe(1);
  expect(launched).toHaveLength(3);
  expect(launched[2]?.stdin.trim()).toStartWith('jit-for-neighborhood-spark-ci-spark-0-');

  for (const done of releases) {
    done();
  }
  await pool.idle();
  expect(pool.activeCount()).toBe(0);
});

test('count-based tracking prevents duplicate burst launches and immediately replaces a crashed boot container', async () => {
  const releases: (() => void)[] = [];
  let jobStates = ['queued', 'queued', 'queued'];
  const config: RunnersConfig = {
    poll_seconds: 10,
    max_slots: 6,
    cache_base: '/tmp/lci-cache',
    defaults: { cpus: 4, memory: '12g', shm_size: '2g' },
    repos: { 'eggdev/neighborhood': { image: 'neighborhood-runner:current', labels: nLab } },
  };
  const pool = Runners.createRunnerPool({
    now: () => 2_000_000,
    hostname: () => 'spark',
    mkdir: () => Promise.resolve(),
    exists: () => false,
    del: () => Promise.resolve(),
    fetchJson(_token, route) {
      if (route.endsWith('/actions/runners?per_page=100')) {
        return Promise.resolve({ status: 200, data: { runners: [] } });
      }
      if (route === '/repos/eggdev/neighborhood/actions/runs?per_page=30') {
        return Promise.resolve({
          status: 200,
          data: { workflow_runs: [mkRun(301, 'pull_request', 'in_progress', '00:00')] },
        });
      }
      if (route === '/repos/eggdev/neighborhood/actions/runs/301/jobs?filter=latest&per_page=100') {
        return Promise.resolve({
          status: 200,
          data: {
            jobs: jobStates.map((status, idx) => ({
              id: 3000 + idx,
              status,
              labels: nLab,
              created_at: t(`00:0${idx}`),
            })),
          },
        });
      }
      throw new Error(`Unexpected GET ${route}`);
    },
    postJson: (_token, _route, body) =>
      Promise.resolve({ encoded_jit_config: `jit-${(body as { name: string }).name}` }),
    spawnRunner: () =>
      new Promise<number>((resolve) => {
        releases.push(() => resolve(0));
      }),
  });

  // Burst of 3 queued jobs launches 3 runners.
  await pool.poll(config, 'gh-tok');
  expect(pool.activeCount()).toBe(3);
  expect(releases).toHaveLength(3);

  // Two claimed (in_progress), one still booting (queued): launches 0 extras.
  jobStates = ['in_progress', 'in_progress', 'queued'];
  await pool.poll(config, 'gh-tok');
  expect(pool.activeCount()).toBe(3);
  expect(releases).toHaveLength(3);

  // Booting runner crashes while third job is still queued: next poll launches 1 replacement immediately.
  releases[2]?.();
  await Promise.resolve();
  await Promise.resolve();
  expect(pool.activeCount()).toBe(2);
  await pool.poll(config, 'gh-tok');
  expect(pool.activeCount()).toBe(3);
  expect(releases).toHaveLength(4);

  for (const done of releases) {
    done();
  }
  await pool.idle();
  expect(pool.activeCount()).toBe(0);
});
