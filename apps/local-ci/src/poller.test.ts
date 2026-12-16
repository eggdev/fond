import { expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Config } from '@/config';
import { createPoller } from '@/poller';
import type { JobRequest } from '@/sandbox';

const temp = mkdtempSync(path.join(os.tmpdir(), 'local-ci-'));
const state = path.join(temp, 'state.json');
const priorSha = 'c'.repeat(40);
let pullSha = priorSha;
let pullOpen = true;
let failNext = false;
const oldSha = 'a'.repeat(40);
const newSha = 'b'.repeat(40);
// The previous build's persisted PR shape must survive enabling main checks.
writeFileSync(
  state,
  JSON.stringify({
    'eggdev/clutch#7': { sha: priorSha, draft: false, done: { validate: 'done' } },
  }),
);
let sha = oldSha;
const jobs: JobRequest[] = [];
const posts: { route: string; body: unknown }[] = [];
let finish: (() => void) | undefined;
let fetched = 0;
const started = Promise.withResolvers<null>();
const { initializeSlots, poll, idle } = createPoller(temp, {
  readSecrets: () => ({}),
  api: (_token: string, method: string, route: string, body?: unknown) => {
    if (method === 'POST') {
      posts.push({ route, body });
      return Promise.resolve({});
    }
    if (route.includes('/pulls?')) {
      if (!pullOpen) {
        return Promise.resolve([]);
      }
      return Promise.resolve([
        {
          number: 7,
          draft: false,
          user: { login: 'eggdev' },
          head: { sha: pullSha, repo: { full_name: 'eggdev/clutch', fork: false } },
          base: { repo: {} },
        },
      ]);
    }
    if (route.includes('/commits/')) {
      expect(route).toEndWith('/trunk');
      return Promise.resolve({ sha });
    }
    return Promise.resolve({ default_branch: 'trunk', full_name: 'eggdev/clutch' });
  },
  fetchMirror: () => {
    fetched += 1;
    return Promise.resolve();
  },
  runJob: async (request: JobRequest) => {
    jobs.push(request);
    await request.onStart();
    started.resolve(null);
    if (request.target.sha === oldSha) {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return { state: 'success', description: 'Passed' };
    }
    if (failNext) {
      failNext = false;
      throw new Error('mirror temporarily unavailable');
    }
    return { state: 'success', description: 'Passed' };
  },
});

const config: Config = {
  poll_seconds: 30,
  max_jobs: 1,
  log_days: 14,
  image: 'test',
  defaults: { cpus: 1, memory: '1g', timeout_minutes: 1 },
  repos: {
    'eggdev/clutch': { checks: ['validate'], authors: ['eggdev'], main: { checks: ['validate'] } },
  },
};

test('poll runs main once, lets a moved main finish, posts statuses and preserves old PR state', async () => {
  try {
    initializeSlots(1);
    await poll(config, 'test');
    await started.promise;
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.target.payload['ref']).toBe('refs/heads/trunk');
    await poll(config, 'test');
    expect(jobs).toHaveLength(1);
    sha = newSha;
    await poll(config, 'test');
    expect(jobs[0]?.signal.aborted).toBe(false);
    expect(jobs).toHaveLength(1);
    expect(JSON.parse(readFileSync(state, 'utf-8'))[`eggdev/clutch@${oldSha}`]).toBeDefined();
    finish?.();
    await idle();
    await poll(config, 'test');
    await idle();
    expect(jobs).toHaveLength(2);
    const stored = JSON.parse(readFileSync(state, 'utf-8'));
    expect(stored[`eggdev/clutch@${oldSha}`]).toBeUndefined();
    expect(stored[`eggdev/clutch@${priorSha}`]).toBeDefined();
    expect(stored[`eggdev/clutch@${newSha}`]).toBeDefined();
    expect(jobs[1]?.target.sha).toBe(newSha);
    expect(posts).toContainEqual({
      route: `/repos/eggdev/clutch/statuses/${newSha}`,
      body: { state: 'success', context: 'validate', description: 'Passed' },
    });
    await poll(config, 'test');
    expect(jobs).toHaveLength(2);
    expect(fetched).toBe(2);
    expect(JSON.parse(readFileSync(state, 'utf-8'))['eggdev/clutch#7'].done.validate).toBe('done');
    // A shared PR/main SHA reuses both the in-flight job and its completed status/log.
    pullSha = newSha;
    await poll(config, 'test');
    await idle();
    expect(jobs).toHaveLength(2);
    sha = 'd'.repeat(40);
    pullSha = sha;
    failNext = true;
    await poll(config, 'test');
    await idle();
    expect(jobs).toHaveLength(3);
    await poll(config, 'test');
    await idle();
    expect(jobs).toHaveLength(4);
    expect(jobs[2]?.logFile).toBe(jobs[3]?.logFile);
    expect(
      posts.filter(
        (post) => post.route.endsWith(sha) && (post.body as { state: string }).state === 'success',
      ),
    ).toHaveLength(1);
    delete config.repos['eggdev/clutch']?.main;
    await poll(config, 'test');
    expect(JSON.parse(readFileSync(state, 'utf-8'))['eggdev/clutch#main']).toBeUndefined();
    expect(JSON.parse(readFileSync(state, 'utf-8'))[`eggdev/clutch@${sha}`]).toBeDefined();
    pullOpen = false;
    await poll(config, 'test');
    expect(Object.keys(JSON.parse(readFileSync(state, 'utf-8')))).toEqual([]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('a skipped draft sharing main head reruns when ready, but missing jobs are terminal', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-draft-'));
  let draft = true;
  const same = 'e'.repeat(40);
  const runs: { draft: boolean; job: string }[] = [];
  const local = createPoller(dir, {
    readSecrets: () => ({}),
    fetchMirror: () => Promise.resolve(),
    api: (_token, method, route) => {
      if (method === 'POST') {
        return Promise.resolve({});
      }
      if (route.includes('/pulls?')) {
        return Promise.resolve([
          {
            number: 8,
            draft,
            user: { login: 'eggdev' },
            head: { sha: same, repo: { full_name: 'eggdev/clutch', fork: false } },
            base: { repo: {} },
          },
        ]);
      }
      if (route.includes('/commits/')) {
        return Promise.resolve({ sha: same });
      }
      return Promise.resolve({ default_branch: 'main' });
    },
    runJob: (request) => {
      runs.push({ draft: request.target.draft, job: request.job });
      if (request.job === 'missing') {
        return Promise.resolve({
          state: 'error',
          description: 'No pull_request job named missing at this commit',
          terminal: true,
        });
      }
      return Promise.resolve({
        state: 'success',
        description: request.target.draft ? 'Skipped' : 'Passed',
        skipped: request.target.draft,
      });
    },
  });
  const settings: Config = {
    ...config,
    repos: {
      'eggdev/clutch': {
        checks: ['validate', 'missing'],
        authors: ['eggdev'],
        main: { checks: [] },
      },
    },
  };
  try {
    local.initializeSlots(1);
    await local.poll(settings, 'test');
    await local.idle();
    for (let count = 0; count < 4; count += 1) {
      await local.poll(settings, 'test');
      await local.idle();
    }
    expect(runs.filter((run) => run.job === 'validate')).toEqual([
      { draft: true, job: 'validate' },
    ]);
    draft = false;
    await local.poll(settings, 'test');
    await local.idle();
    expect(runs.filter((run) => run.job === 'validate')).toEqual([
      { draft: true, job: 'validate' },
      { draft: false, job: 'validate' },
    ]);
    expect(runs.filter((run) => run.job === 'missing')).toHaveLength(1);
    await local.poll(settings, 'test');
    await local.idle();
    expect(runs).toHaveLength(3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('failed final status survives restart and retries only the POST with backoff', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-post-'));
  let runs = 0;
  let attempts = 0;
  let now = 10_000;
  let final = '';
  const overrides = {
    now: () => now,
    readSecrets: () => ({}),
    fetchMirror: async () => {},
    runJob: () => {
      runs += 1;
      return Promise.resolve({ state: 'success' as const, description: 'Passed' });
    },
    api: (_token: string, method: string, route: string, body?: unknown) => {
      if (method === 'POST') {
        const status = body as { state: string };
        if (status.state !== 'pending') {
          attempts += 1;
          if (attempts === 1) {
            return Promise.reject(new Error('GitHub unavailable'));
          }
          final = status.state;
        }
        return Promise.resolve({});
      }
      if (route.includes('/pulls?')) {
        return Promise.resolve([]);
      }
      return Promise.resolve(
        route.includes('/commits/') ? { sha: newSha } : { default_branch: 'main' },
      );
    },
  };
  try {
    const first = createPoller(dir, overrides);
    first.initializeSlots(1);
    await first.poll(
      {
        ...config,
        repos: { 'eggdev/clutch': { checks: [], authors: [], main: { checks: ['validate'] } } },
      },
      'test',
    );
    await first.idle();
    expect(runs).toBe(1);
    expect(attempts).toBe(1);
    const restarted = createPoller(dir, overrides);
    restarted.initializeSlots(1);
    await restarted.poll(
      {
        ...config,
        repos: { 'eggdev/clutch': { checks: [], authors: [], main: { checks: ['validate'] } } },
      },
      'test',
    );
    expect(attempts).toBe(1);
    now += 2000;
    await restarted.poll(
      {
        ...config,
        repos: { 'eggdev/clutch': { checks: [], authors: [], main: { checks: ['validate'] } } },
      },
      'test',
    );
    await restarted.idle();
    expect(runs).toBe(1);
    expect(attempts).toBe(2);
    expect(final).toBe('success');
    expect(
      JSON.parse(readFileSync(path.join(dir, 'state.json'), 'utf-8'))[`eggdev/clutch@${newSha}`]
        .pending,
    ).toEqual({});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
