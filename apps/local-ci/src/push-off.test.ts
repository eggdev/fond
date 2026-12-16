import { expect, spyOn, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Config } from '@/config';
import { createPoller } from '@/poller';
import * as Requests from '@/requests';
import type { JobRequest } from '@/sandbox';

test('with main.push false, a main move runs nothing, and a test request still runs its jobs', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-push-off-'));
  const spy = spyOn(console, 'log').mockImplementation(() => {});
  const tip = 'a'.repeat(40);
  const routes: string[] = [];
  const jobs: string[] = [];
  try {
    const { poll, initializeSlots, idle } = createPoller(dir, {
      readSecrets: () => ({}),
      fetchMirror: () => Promise.resolve(),
      isAncestor: () => Promise.resolve(true),
      api: (_token: string, method: string, route: string) => {
        routes.push(`${method} ${route}`);
        if (route.includes('/pulls?')) {
          return Promise.resolve([]);
        }
        if (route.includes('/commits/')) {
          return Promise.resolve({ sha: tip });
        }
        return Promise.resolve({ default_branch: 'trunk', full_name: 'eggdev/clutch' });
      },
      runJob: (request: JobRequest) => {
        jobs.push(`${request.target.sha[0]} ${request.job}`);
        return Promise.resolve({ state: 'success', description: 'Passed' });
      },
    });
    initializeSlots(1);
    const checks = ['validate', 'journeys'];
    const config: Config = {
      poll_seconds: 30,
      max_jobs: 1,
      log_days: 14,
      image: 'test',
      defaults: { cpus: 1, memory: '1g', timeout_minutes: 1 },
      repos: {
        'eggdev/clutch': { checks: [], authors: ['eggdev'], main: { checks, push: false } },
      },
    };
    await poll(config, 'test');
    await idle();
    expect(jobs).toEqual([]);
    expect(routes.some((route) => route.includes('/commits/'))).toBe(false);
    const bisect = 'b'.repeat(40);
    await Requests.writeTestRequest(dir, 'eggdev/clutch', bisect, ['journeys']);
    await poll(config, 'test');
    await idle();
    expect(jobs).toEqual(['b journeys']);
  } finally {
    spy.mockRestore();
    rmSync(dir, { recursive: true, force: true });
  }
});
