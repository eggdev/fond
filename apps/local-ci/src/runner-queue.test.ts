import { expect, test } from 'bun:test';

import * as ConsoleGuard from '@tools/testing/console-guard';

import { createRunnerQueue } from '@/runner-queue';
import type { RunnersConfig } from '@/runners';

const first = 'org/first';
const second = 'org/second';
const config: RunnersConfig = {
  poll_seconds: 10,
  max_slots: 4,
  defaults: { cpus: 4, memory: '12g', shm_size: '2g' },
  repos: {
    [first]: { image: 'first', labels: ['linux', 'first'] },
    [second]: { image: 'second', labels: ['linux', 'second'] },
  },
};
const runs = (repo: string) => `/repos/${repo}/actions/runs?per_page=30`;
const jobs = (repo: string, id: number) =>
  `/repos/${repo}/actions/runs/${id}/jobs?filter=latest&per_page=100`;
const run = (id: number, event = 'pull_request', status = 'queued') => ({
  id,
  event,
  status,
  created_at: `2026-12-11T00:00:${String(id).padStart(2, '0')}Z`,
});
const job = (id: number, labels = ['linux'], status = 'queued') => ({ id, status, labels });

test('a slow repository overlaps job discovery under one six-request cap, with one GET per route', async () => {
  const release = Promise.withResolvers<null>();
  const routes: string[] = [];
  let pending = 0;
  let peak = 0;
  const active = globalThis.Array.from({ length: 8 }, (_, index) => run(index + 1));
  const queue = createRunnerQueue(
    {
      async fetchJson(_token, route) {
        routes.push(route);
        pending += 1;
        peak = Math.max(peak, pending);
        if (route === runs(first)) {
          await release.promise;
        } else if (route === jobs(second, 1)) {
          release.resolve(null);
        }
        await Promise.resolve();
        pending -= 1;
        if (route === runs(first) || route === runs(second)) {
          return {
            status: 200,
            data: { workflow_runs: [...active, run(1), run(9, 'push', 'completed')] },
          };
        }
        return { status: 200, data: { jobs: [job(1)] } };
      },
    },
    () => 0,
  );
  const found = await queue(config, 'token');
  expect(peak).toBe(6);
  expect(routes.toSorted()).toEqual(
    [first, second]
      .flatMap((repo) => [runs(repo), ...active.map((r) => jobs(repo, r.id))])
      .toSorted(),
  );
  expect(found).toHaveLength(16);
  // The repository that answered first must not win a tie.
  expect(found.slice(0, 2).map((entry) => entry.repo)).toEqual([first, second]);
});

test('labels and booting runners are scoped to a repository before global push and age ordering', async () => {
  const data: globalThis.Record<string, unknown> = {
    [runs(first)]: { workflow_runs: [run(2), run(8, 'push', 'in_progress')] },
    [runs(second)]: { workflow_runs: [run(1), run(9, 'push')] },
    [jobs(first, 2)]: {
      jobs: [
        job(21, ['first']),
        { ...job(22), created_at: run(3).created_at },
        job(23, []),
        job(24, ['linux', 'second']),
        job(25, ['linux'], 'completed'),
      ],
    },
    [jobs(first, 8)]: {
      jobs: [job(81), job(82, ['first'], 'in_progress'), job(83, ['second'], 'in_progress')],
    },
    [jobs(second, 1)]: { jobs: [job(11, ['linux', 'second'])] },
    [jobs(second, 9)]: { jobs: [{ ...job(91), created_at: run(7).created_at }] },
  };
  const queue = createRunnerQueue(
    { fetchJson: (_token, route) => Promise.resolve({ status: 200, data: data[route] }) },
    (repo) => (repo === first ? 2 : 0),
  );
  const found = await queue(config, 'token');
  expect(found.map((entry) => [entry.rc.image, entry.job.id, entry.tier])).toEqual([
    ['second', 91, 0],
    ['first', 81, 0],
    ['second', 11, 1],
    ['first', 21, 1],
  ]);
});

test('304 revalidates each list independently and completed runs take their job ETags with them', async () => {
  const seen: [string, string | undefined][] = [];
  let poll = 0;
  const queue = createRunnerQueue(
    {
      fetchJson(_token, route, etag) {
        if (route === runs(second)) {
          return Promise.resolve({ status: 200, data: { workflow_runs: [] } });
        }
        seen.push([route, etag]);
        if (poll === 1 || (poll === 2 && route === runs(first))) {
          return Promise.resolve({ status: 304 });
        }
        if (route === runs(first)) {
          const status = poll === 3 ? 'completed' : 'in_progress';
          const data = { workflow_runs: [run(1, 'push', status)] };
          return Promise.resolve({ status: 200, etag: `run-${poll}`, data });
        }
        const data = { jobs: [job(10 + poll)] };
        return Promise.resolve({ status: 200, etag: `job-${poll}`, data });
      },
    },
    () => 0,
  );
  for (const ids of [[10], [10], [12], [], [14]]) {
    const found = await queue(config, 'token');
    expect(found.map((entry) => entry.job.id)).toEqual(ids);
    poll += 1;
  }
  expect(seen).toEqual([
    [runs(first), undefined],
    [jobs(first, 1), undefined],
    [runs(first), 'run-0'],
    [jobs(first, 1), 'job-0'],
    [runs(first), 'run-0'],
    [jobs(first, 1), 'job-0'],
    [runs(first), 'run-0'],
    [runs(first), 'run-3'],
    [jobs(first, 1), undefined],
  ]);
});

test('an incomplete repository contributes no jobs, leaks no credentials and recovers next poll', async () => {
  ConsoleGuard.allowConsole('error', `runners poll ${first}: could not read the GitHub queue`);
  let poll = 0;
  const queue = createRunnerQueue(
    {
      fetchJson(token, route) {
        if (route === runs(first) && poll === 2) {
          return Promise.resolve({ status: 503 });
        }
        if (route === runs(first) || route === runs(second)) {
          return Promise.resolve({ status: 200, data: { workflow_runs: [run(1), run(2)] } });
        }
        if (route === jobs(first, 2) && poll === 1) {
          throw new Error(`Request failed with Bearer ${token}`);
        }
        return Promise.resolve({ status: 200, etag: 'jobs', data: { jobs: [job(1)] } });
      },
    },
    () => 0,
  );
  const healthy = [first, second, first, second];
  for (const expected of [healthy, [second, second], [second, second], healthy]) {
    const found = await queue(config, 'private-key');
    expect(found.map((entry) => entry.repo)).toEqual(expected);
    poll += 1;
  }
});
