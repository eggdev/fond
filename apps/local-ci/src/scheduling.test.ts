import { expect, spyOn, test } from 'bun:test';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Config } from '@/config';
import type { Outcome } from '@/plan';
import { createPoller } from '@/poller';
import * as Requests from '@/requests';
import type { JobRequest } from '@/sandbox';

type Run = JobRequest & { release: (state?: 'success' | 'failure') => void };

function at(letter: string) {
  return letter.repeat(40);
}

/** A fake GitHub and job runner with one slot. Each job blocks until the test releases it. */
function harness(checks: string[], mainChecks: string[]) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-scheduling-'));
  const world = {
    tip: at('a'),
    pulls: [] as { number: number; sha: string }[],
    history: new Set<string>(),
  };
  const runs: Run[] = [];
  const waiters: { ready: () => boolean; resolve: () => void }[] = [];
  const wake = () => {
    for (const waiter of waiters.filter((each) => each.ready())) {
      waiter.resolve();
    }
  };
  const statuses: { sha: string; state: string; context: string; description: string }[] = [];
  const overrides = {
    readSecrets: () => ({}),
    fetchMirror: () => Promise.resolve(),
    isAncestor: (_repo: string, commit: string, branch: string) => {
      expect(branch).toBe('trunk');
      return Promise.resolve(world.history.has(commit) || commit === world.tip);
    },
    api: (_token: string, method: string, route: string, body?: unknown) => {
      if (method === 'POST') {
        const status = body as { state: string; context: string; description: string };
        statuses.push({ sha: route.split('/').at(-1) ?? '', ...status });
        wake();
        return Promise.resolve({});
      }
      if (route.includes('/pulls?')) {
        return Promise.resolve(
          world.pulls.map((pull) => ({
            number: pull.number,
            draft: false,
            user: { login: 'eggdev' },
            head: { sha: pull.sha, repo: { full_name: 'eggdev/clutch', fork: false } },
            base: { repo: {} },
          })),
        );
      }
      if (route.includes('/commits/')) {
        return Promise.resolve({ sha: world.tip });
      }
      return Promise.resolve({ default_branch: 'trunk', full_name: 'eggdev/clutch' });
    },
    runJob: (request: JobRequest) =>
      new Promise<Outcome>((resolve) => {
        request.signal.addEventListener('abort', () => {
          resolve({ state: 'error', description: 'Cancelled by a newer commit', cancelled: true });
        });
        runs.push({
          ...request,
          release: (state = 'success') => {
            resolve({ state, description: state === 'success' ? 'Passed' : 'Failed' });
          },
        });
        wake();
      }),
  };
  const settings: Config = {
    poll_seconds: 30,
    max_jobs: 1,
    log_days: 14,
    image: 'test',
    defaults: { cpus: 1, memory: '1g', timeout_minutes: 1 },
    repos: { 'eggdev/clutch': { checks, authors: ['eggdev'], main: { checks: mainChecks } } },
  };
  const when = (ready: () => boolean) =>
    ready()
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          waiters.push({ ready, resolve });
        });
  const logs: string[] = [];
  const spy = spyOn(console, 'log').mockImplementation((...parts: unknown[]) => {
    logs.push(parts.join(' '));
    wake();
  });
  return {
    dir,
    world,
    runs,
    statuses,
    logs,
    /** A new service process on the same state directory. */
    start: () => {
      const poller = createPoller(dir, overrides);
      poller.initializeSlots(1);
      return { ...poller, tick: () => poller.poll(settings, 'test') };
    },
    /** Resolves once the runner has started `count` jobs in all. */
    until: (count: number) => when(() => runs.length >= count),
    /** Resolves once `job` at the commit of `letter` has ended and posted its status. */
    ended: (letter: string, job: string) =>
      when(() => logs.some((line) => line.includes(` ${at(letter).slice(0, 8)} ${job}: `))),
    jobs: () => runs.map((run) => `${run.target.sha[0]} ${run.job}`),
    finals: () =>
      statuses
        .filter((status) => status.state !== 'pending')
        .map((status) => `${status.sha[0]} ${status.context} ${status.state}`),
    close: () => {
      spy.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('a main move during a run neither aborts it nor starts, and the newest tip runs next', async () => {
  const h = harness([], ['validate']);
  try {
    const ci = h.start();
    await ci.tick();
    await h.until(1);
    h.world.tip = at('b');
    await ci.tick();
    h.world.tip = at('c');
    await ci.tick();
    expect(h.jobs()).toEqual(['a validate']);
    expect(h.runs[0]?.signal.aborted).toBe(false);
    expect(h.logs).toContain(
      'eggdev/clutch#main bbbbbbbb: coalesced, because the main run of aaaaaaaa is in flight.',
    );
    h.runs[0]?.release();
    await ci.idle();
    await ci.tick();
    await h.until(2);
    expect(h.jobs()).toEqual(['a validate', 'c validate']);
    expect(h.runs[1]?.target.payload['ref']).toBe('refs/heads/trunk');
    expect(h.logs).toContain(
      'eggdev/clutch#main cccccccc: newest tip after aaaaaaaa; skipped bbbbbbbb.',
    );
    h.runs[1]?.release('failure');
    await ci.idle();
    await ci.tick();
    expect(h.runs).toHaveLength(2);
    expect(h.finals()).toEqual(['a validate success', 'c validate failure']);
    expect(h.statuses.some((status) => status.sha === at('b'))).toBe(false);
  } finally {
    h.close();
  }
});

test('a restart resumes the interrupted main run before the newest tip, without rerunning its finished jobs', async () => {
  const h = harness([], ['validate', 'journeys']);
  try {
    const before = h.start();
    await before.tick();
    await h.until(1);
    h.runs[0]?.release();
    await h.ended('a', 'validate');
    await h.until(2);
    expect(h.jobs()).toEqual(['a validate', 'a journeys']);
    // The service stops while journeys runs on a, and main moves meanwhile.
    h.world.tip = at('b');
    const after = h.start();
    await after.tick();
    await h.until(3);
    expect(h.jobs()).toEqual(['a validate', 'a journeys', 'a journeys']);
    expect(h.logs).toContain(
      'eggdev/clutch#main aaaaaaaa: resumes the main run that a restart interrupted, before bbbbbbbb.',
    );
    await after.tick();
    expect(h.runs).toHaveLength(3);
    h.runs[2]?.release();
    await after.idle();
    await after.tick();
    await h.until(4);
    h.runs[3]?.release();
    await h.until(5);
    expect(h.jobs().slice(3)).toEqual(['b validate', 'b journeys']);
  } finally {
    h.close();
  }
});

test('a test request runs only the named jobs at that commit, ahead of waiting main jobs, and ends', async () => {
  const h = harness([], ['validate', 'journeys']);
  const tested = at('7');
  h.world.history.add(tested);
  try {
    const ci = h.start();
    await ci.tick();
    await h.until(1);
    expect(h.jobs()).toEqual(['a validate']);
    await Requests.writeTestRequest(h.dir, 'eggdev/clutch', tested.toUpperCase(), ['journeys']);
    await ci.tick();
    expect(h.logs).toContain(`eggdev/clutch ${tested}: test request queued for journeys`);
    expect(h.logs).toContain(`eggdev/clutch ${tested}: test request started journeys`);
    // The test is not a main run: the new tip still waits for a's run alone.
    h.world.tip = at('b');
    await ci.tick();
    h.runs[0]?.release();
    await h.until(2);
    const probe = h.runs[1];
    expect(`${probe?.target.sha} ${probe?.job}`).toBe(`${tested} journeys`);
    expect(probe?.target.event).toBe('push');
    expect(probe?.target.payload).toMatchObject({ ref: 'refs/heads/trunk', after: tested });
    await ci.tick();
    expect(probe?.signal.aborted).toBe(false);
    probe?.release('failure');
    await h.ended('7', 'journeys');
    await h.until(3);
    expect(h.jobs()).toEqual(['a validate', '7 journeys', 'a journeys']);
    expect(h.statuses).toContainEqual({
      sha: tested,
      state: 'failure',
      context: 'journeys',
      description: 'Failed',
    });
    await ci.tick();
    expect(h.logs).toContain(`eggdev/clutch ${tested}: test request finished journeys`);
    expect(readdirSync(path.join(h.dir, 'test'))).toEqual([]);
    h.runs[2]?.release();
    await ci.idle();
    await ci.tick();
    await h.until(4);
    expect(h.jobs().slice(3)).toEqual(['b validate']);
  } finally {
    h.close();
  }
});

test('a test request runs every main check when it names none, and survives a restart without repeats', async () => {
  const h = harness([], ['validate', 'journeys']);
  const tested = at('7');
  h.world.history.add(tested);
  try {
    const before = h.start();
    await Requests.writeTestRequest(h.dir, 'eggdev/clutch', tested, []);
    await before.tick();
    await h.until(1);
    // Test jobs queue ahead of the first main run's.
    expect(h.jobs()).toEqual(['7 validate']);
    h.runs[0]?.release();
    await h.ended('7', 'validate');
    await h.until(2);
    expect(h.jobs()).toEqual(['7 validate', '7 journeys']);
    const after = h.start();
    await after.tick();
    await h.until(3);
    expect(h.jobs()).toEqual(['7 validate', '7 journeys', '7 journeys']);
    expect(readdirSync(path.join(h.dir, 'test'))).toHaveLength(1);
  } finally {
    h.close();
  }
});

test('a test request runs a job again at a commit that already has its result, such as a red main head', async () => {
  const h = harness([], ['validate', 'journeys']);
  try {
    const ci = h.start();
    await ci.tick();
    await h.until(1);
    h.runs[0]?.release();
    await h.until(2);
    h.runs[1]?.release('failure');
    await ci.idle();
    await ci.tick();
    expect(h.finals()).toEqual(['a validate success', 'a journeys failure']);
    await Requests.writeTestRequest(h.dir, 'eggdev/clutch', at('a'), ['journeys']);
    await ci.tick();
    await h.until(3);
    expect(h.jobs()).toEqual(['a validate', 'a journeys', 'a journeys']);
    h.runs[2]?.release();
    await ci.idle();
    await ci.tick();
    expect(h.finals()).toEqual(['a validate success', 'a journeys failure', 'a journeys success']);
    expect(h.logs).toContain(`eggdev/clutch ${at('a')}: test request finished journeys`);
    // The finished request is gone, and a later poll runs nothing more.
    await ci.tick();
    expect(h.runs).toHaveLength(3);
    expect(readdirSync(path.join(h.dir, 'test'))).toEqual([]);
  } finally {
    h.close();
  }
});

test('a test request outside the default branch history, main checks or config is refused', async () => {
  const h = harness(['validate'], ['validate']);
  const side = at('9');
  try {
    const ci = h.start();
    await ci.tick();
    await h.until(1);
    h.runs[0]?.release();
    await ci.idle();
    await Requests.writeTestRequest(h.dir, 'eggdev/clutch', side, []);
    await Requests.writeTestRequest(h.dir, 'eggdev/clutch', at('a'), ['lint']);
    await Requests.writeTestRequest(h.dir, 'eggdev/other', at('a'), []);
    writeFileSync(path.join(h.dir, 'test', '0-garbage'), 'eggdev/clutch not-a-sha');
    await ci.tick();
    expect(h.runs).toHaveLength(1);
    expect(readdirSync(path.join(h.dir, 'test'))).toEqual([]);
    expect(h.logs).toEqual(
      expect.arrayContaining([
        `eggdev/clutch ${side}: test request refused, because the commit is not in the history of trunk.`,
        `eggdev/clutch ${at('a')}: test request refused, because "lint" is not a main check.`,
        `eggdev/other ${at('a')}: test request refused, because "eggdev/other" has no main checks in config.`,
        'eggdev/clutch not-a-sha: test request refused, because its commit id is not 40 hex characters.',
      ]),
    );
  } finally {
    h.close();
  }
});

test('a newer pull request head still cancels the older one, but not a run on a main commit', async () => {
  const h = harness(['validate'], ['validate']);
  try {
    const ci = h.start();
    await ci.tick();
    await h.until(1);
    h.runs[0]?.release();
    await ci.idle();
    h.world.pulls = [{ number: 9, sha: at('d') }];
    await ci.tick();
    await h.until(2);
    h.world.pulls = [{ number: 9, sha: at('e') }];
    await ci.tick();
    await h.until(3);
    expect(h.runs[1]?.signal.aborted).toBe(true);
    expect(h.jobs()).toEqual(['a validate', 'd validate', 'e validate']);
    // The head lands on main and the pull request closes. Main moves on, and e is not aborted.
    h.world.tip = at('e');
    h.world.pulls = [];
    await ci.tick();
    h.world.tip = at('f');
    await ci.tick();
    expect(h.runs[2]?.signal.aborted).toBe(false);
    expect(h.runs).toHaveLength(3);
    h.runs[2]?.release();
    await ci.idle();
    await ci.tick();
    await h.until(4);
    expect(h.jobs().at(-1)).toBe('f validate');
    expect(h.finals()).toEqual(['a validate success', 'e validate success']);
  } finally {
    h.close();
  }
});

test('a main job takes the next free slot ahead of pull request jobs that waited longer', async () => {
  const h = harness(['validate'], ['validate']);
  try {
    const ci = h.start();
    await ci.tick();
    await h.until(1);
    h.runs[0]?.release();
    await ci.idle();
    // Two pull requests take the one slot and the queue; then main moves.
    h.world.pulls = [
      { number: 1, sha: at('d') },
      { number: 2, sha: at('e') },
    ];
    await ci.tick();
    await h.until(2);
    h.world.tip = at('b');
    await ci.tick();
    h.runs[1]?.release();
    await h.until(3);
    expect(h.jobs()).toEqual(['a validate', 'd validate', 'b validate']);
    h.runs[2]?.release();
    await h.until(4);
    expect(h.jobs().at(-1)).toBe('e validate');
  } finally {
    h.close();
  }
});
