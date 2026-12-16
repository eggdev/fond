import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import path from 'node:path';

import type { Config } from '@/config';
import * as ModConfig from '@/config';
import * as Execute from '@/execute';
import * as Github from '@/github';
import type { Outcome, Pull, Target } from '@/plan';
import * as Plan from '@/plan';
import type { TestRequest } from '@/requests';
import * as Requests from '@/requests';
import * as Sandbox from '@/sandbox';
import type { Kind } from '@/slots';
import * as Slots from '@/slots';
import type { Seen } from '@/store';
import { createStore } from '@/store';

const runtime = {
  now: Date.now,
  api: Github.api,
  fetchMirror: Sandbox.fetchMirror,
  isAncestor: Requests.isAncestor,
  runJob: Sandbox.runJob,
  readSecrets: ModConfig.readSecrets,
  readPrivate: ModConfig.readPrivate,
};

type Repository = { default_branch: string; [key: string]: unknown };

/** A target of one poll, with the jobs to run there. */
type Planned = { target: Target; checks: string[]; kind: Kind };

/** The scheduler owns its state directory and job execution boundary. */
export function createPoller(
  stateDir = ModConfig.paths.state,
  overrides: Partial<typeof runtime> = {},
) {
  const io = { ...runtime, ...overrides };
  const { seen, save, deliver, remember, retryStatuses } = createStore(stateDir, io);
  const reruns = path.join(stateDir, 'rerun');
  const tests = path.join(stateDir, 'test');
  /** Aborts the jobs of a pull request when a newer commit replaces its head. */
  const heads = new Map<string, AbortController>();
  const running = new Set<string>();
  const tasks = new Set<Promise<void>>();
  const said = new Set<string>();
  /** The CPU slots of `max_jobs`. */
  const cpu = Slots.createPool();
  /** The default-branch commit that this process started each repository's main run on. */
  const startedMain = new Map<string, string>();
  /** The newer default-branch tips that waited while a repository's main run was in flight. */
  const held = new Map<string, Set<string>>();
  /** Test requests that passed their checks, by file name. Each file stays until its run ends. */
  const accepted = new Map<string, TestRequest>();

  const busy = (execution: string) => [...running].some((job) => job.startsWith(`${execution}/`));

  /** Keeps and posts the result of a job. */
  async function settle(
    token: string,
    repo: string,
    ended: { target: Target; job: string; result: Outcome },
  ) {
    const { target, job, result } = ended;
    const execution = `${repo}@${target.sha}`;
    const record = seen.get(execution);
    if (!record) {
      return;
    }
    remember(record, result, job, target.draft);
    await save();
    await deliver(token, repo, target.sha, job, record);
  }

  async function runCheck(
    config: Config,
    token: string,
    repo: string,
    target: Target,
    job: string,
    kind: Kind,
  ) {
    const { key, sha } = target;
    const execution = `${repo}@${sha}`;
    const signal = heads.get(execution)?.signal ?? AbortSignal.abort();
    const logFile = path.join(stateDir, 'logs', repo.replace('/', '__'), sha, `${job}.log`);
    const post = Execute.poster(io, token, repo, target, job);
    running.add(`${execution}/${job}`);
    await post('pending', 'Waiting for a local CI slot');
    const at = await cpu.take(kind, signal, () => Slots.pullRank(target));
    let result = Slots.cancelled;
    if (at !== null) {
      result = await Execute.execute(io, config, token, {
        repo,
        target,
        job,
        at,
        signal,
        logFile,
        post,
      });
      cpu.give(at);
    }
    await settle(token, repo, { target, job, result });
    console.log(`${key} ${sha.slice(0, 8)} ${job}: ${result.state}: ${result.description}`);
    running.delete(`${execution}/${job}`);
  }

  /** Forgets the results of `jobs` (all when null) at `sha`; a running job keeps going. */
  function forgetResults(sha: string, jobs: ReadonlyArray<string> | null) {
    const keep = ([job]: [string, unknown]) =>
      (jobs !== null && !jobs.includes(job)) ||
      [...running].some((each) => each.endsWith(`@${sha}/${job}`));
    for (const record of [...seen.values()].filter((each) => each.sha === sha)) {
      record.done = Object.fromEntries(Object.entries(record.done).filter(keep));
      record.pending = Object.fromEntries(Object.entries(record.pending ?? {}).filter(keep));
      record.skippedDrafts = Object.fromEntries(
        Object.entries(record.skippedDrafts ?? {}).filter(keep),
      );
    }
  }

  /** `local-ci rerun` leaves one file for each request. The service forgets those results. */
  async function takeReruns() {
    for (const name of existsSync(reruns) ? readdirSync(reruns) : []) {
      const [key = '', job] = readFileSync(path.join(reruns, name), 'utf-8').trim().split(' ');
      const record = seen.get(key);
      if (record) {
        forgetResults(record.sha, job ? [job] : null);
      }
      await rm(path.join(reruns, name));
    }
  }

  async function forget(task: Promise<void>) {
    try {
      await task;
    } catch (error) {
      console.log(`Local CI check failed: ${String(error)}`);
    } finally {
      tasks.delete(task);
    }
  }

  function shouldRun(record: Seen, target: Target, execution: string, job: string) {
    return (
      !record.done[job] &&
      !record.pending?.[job] &&
      !record.skippedDrafts?.[job]?.includes(target.draft) &&
      !running.has(`${execution}/${job}`)
    );
  }

  /** Whether any of `checks` at the target's commit has yet to run or is running now. */
  function unfinished(repo: string, target: Target, checks: ReadonlyArray<string>) {
    const execution = `${repo}@${target.sha}`;
    const record = seen.get(execution);
    return (
      busy(execution) ||
      record === undefined ||
      checks.some((job) => shouldRun(record, target, execution, job))
    );
  }

  /**
   * The default-branch target of one poll. While a main run is in flight, a newer
   * tip waits; when the run ends, the newest tip at that poll starts and the tips
   * that waited are skipped. A main run that a restart interrupted ends first.
   */
  function mainTarget(repo: string, repository: Repository, tip: string, checks: string[]) {
    const newest = Plan.pushTarget(repo, repository, tip);
    const current = seen.get(`${repo}#main`)?.sha;
    if (current === undefined || current === tip) {
      held.delete(repo);
      return { target: newest, checks, kind: 'main' as const };
    }
    const prior = Plan.pushTarget(repo, repository, current);
    const execution = `${repo}@${current}`;
    if (busy(execution)) {
      const waited = held.get(repo) ?? new Set<string>();
      held.set(repo, waited);
      if (!waited.has(tip)) {
        waited.add(tip);
        console.log(
          `${repo}#main ${tip.slice(0, 8)}: coalesced, because the main run of ${current.slice(0, 8)} is in flight.`,
        );
      }
      return { target: prior, checks: [], kind: 'main' as const };
    }
    if (startedMain.get(repo) !== current && unfinished(repo, prior, checks)) {
      console.log(
        `${repo}#main ${current.slice(0, 8)}: resumes the main run that a restart interrupted, before ${tip.slice(0, 8)}.`,
      );
      return { target: prior, checks, kind: 'main' as const };
    }
    const skipped = [...(held.get(repo) ?? [])].filter((sha) => sha !== tip);
    held.delete(repo);
    if (skipped.length > 0) {
      console.log(
        `${repo}#main ${tip.slice(0, 8)}: newest tip after ${current.slice(0, 8)}; skipped ${skipped.map((sha) => sha.slice(0, 8)).join(', ')}.`,
      );
    }
    return { target: newest, checks, kind: 'main' as const };
  }

  /**
   * Ends the finished test requests of one repository, accepts its new ones when
   * the commit is in the default branch's history, and gives a target for each one.
   */
  async function testTargets(
    repo: string,
    repository: Repository,
    fresh: TestRequest[],
    fetchOnce: () => Promise<void>,
  ) {
    const target = (request: TestRequest) => ({
      ...Plan.pushTarget(repo, repository, request.sha),
      key: `${repo}#test-${request.sha.slice(0, 8)}`,
    });
    for (const [file, request] of accepted) {
      if (request.repo === repo && !unfinished(repo, target(request), request.jobs)) {
        console.log(`${repo} ${request.sha}: test request finished ${request.jobs.join(', ')}`);
        accepted.delete(file);
        await rm(path.join(tests, file), { force: true });
      }
    }
    for (const request of fresh.filter((each) => each.repo === repo)) {
      await fetchOnce();
      if (!(await io.isAncestor(repo, request.sha, repository.default_branch))) {
        console.log(
          `${repo} ${request.sha}: test request refused, because the commit is not in the history of ${repository.default_branch}.`,
        );
        await rm(path.join(tests, request.file), { force: true });
        continue;
      }
      // A new request runs its jobs again where a result exists (a flake rerun);
      // `acceptedSuffix` then lets a restart resume it without a repeat.
      let accept = request;
      if (!request.file.endsWith(Requests.acceptedSuffix)) {
        forgetResults(request.sha, request.jobs);
        const file = `${request.file}${Requests.acceptedSuffix}`;
        await rename(path.join(tests, request.file), path.join(tests, file));
        accept = { ...request, file };
      }
      accepted.set(accept.file, accept);
      console.log(`${repo} ${request.sha}: test request queued for ${request.jobs.join(', ')}`);
    }
    return [...accepted.values()]
      .filter((request) => request.repo === repo)
      .map((request) => ({ target: target(request), checks: request.jobs, kind: 'test' as const }));
  }

  /** Whether a pull request may run. One that may not is logged once, with why. */
  function trusted(repo: string, pull: Pull, authors: ReadonlyArray<string>) {
    const why = Plan.distrust(repo, pull, authors);
    const note = `${repo}#${pull.number}: not run, because ${why}.`;
    if (why && !said.has(note)) {
      console.log(note);
    }
    return said.add(note) && why === null;
  }

  async function poll(config: Config, token: string) {
    await takeReruns();
    const fresh = await Requests.readTestRequests(tests, config, accepted);
    await retryStatuses(token);
    const live = new Set<string>();
    for (const [repo, rc] of Object.entries(config.repos)) {
      const pulls = (await io.api(
        token,
        'GET',
        `/repos/${repo}/pulls?state=open&per_page=100`,
      )) as Pull[];
      const targets: Planned[] = [];
      let fetched = false;
      const fetchOnce = async () => {
        if (!fetched) {
          await io.fetchMirror(repo, token);
          fetched = true;
        }
      };
      const schedule = async ({ target, checks, kind }: Planned) => {
        const { key } = target;
        const execution = `${repo}@${target.sha}`;
        const record = seen.get(execution) ?? { sha: target.sha, draft: target.draft, done: {} };
        seen.set(execution, record);
        seen.set(key, record);
        if (!heads.has(execution)) {
          heads.set(execution, new AbortController());
        }
        if (kind === 'main') {
          startedMain.set(repo, target.sha);
        }
        const todo = checks.filter((job) => shouldRun(record, target, execution, job));
        if (todo.length > 0) {
          await fetchOnce();
          console.log(
            kind === 'test'
              ? `${repo} ${target.sha}: test request started ${todo.join(', ')}`
              : `${key} ${target.sha} ${target.event}: queued ${todo.join(', ')}`,
          );
        }
        for (const job of todo) {
          const task = runCheck(config, token, repo, target, job, kind);
          tasks.add(task);
          void forget(task);
        }
      };
      for (const pull of pulls.filter((each) => trusted(repo, each, rc.authors))) {
        targets.push({ target: Plan.pullTarget(repo, pull), checks: rc.checks, kind: 'pull' });
      }
      if (rc.main) {
        const repository = (await io.api(token, 'GET', `/repos/${repo}`)) as Repository;
        // Test requests go first, so their jobs queue ahead of a new main run's.
        targets.unshift(...(await testTargets(repo, repository, fresh, fetchOnce)));
        if (rc.main.push !== false) {
          const branch = encodeURIComponent(repository.default_branch);
          const tip = await io.api(token, 'GET', `/repos/${repo}/commits/${branch}`);
          targets.push(mainTarget(repo, repository, (tip as { sha: string }).sha, rc.main.checks));
        }
      }
      const active = new Set(targets.map(({ target }) => `${repo}@${target.sha}`));
      for (const execution of active) {
        live.add(execution);
      }
      // The main run in flight and each accepted test request stay targets until
      // their jobs end, so only a superseded pull request head is aborted here.
      for (const [execution, controller] of heads) {
        if (execution.startsWith(`${repo}@`) && !active.has(execution)) {
          controller.abort();
          heads.delete(execution);
        }
      }
      for (const planned of targets) {
        await schedule(planned);
      }
      for (const key of seen.keys()) {
        if (key.startsWith(`${repo}#`) && !targets.some(({ target }) => key === target.key)) {
          seen.delete(key);
        }
      }
    }
    for (const [key, record] of seen) {
      if (
        key.includes('@') &&
        !live.has(key) &&
        Object.keys(record.pending ?? {}).length === 0 &&
        !busy(key)
      ) {
        seen.delete(key);
      }
    }
    await save();
  }

  /** `count` CPU slots. */
  function initializeSlots(count: number) {
    cpu.add(count);
  }

  async function idle() {
    await Promise.all(tasks);
    tasks.clear();
  }
  return { poll, initializeSlots, idle };
}
