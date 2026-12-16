import type { RunnerRepoConfig, RunnersConfig, RunnersIo } from '@/runners';

type WorkflowRun = { id: number; event: string; status: string; created_at?: string };
type WorkflowJob = { id: number; status: string; labels: string[]; created_at?: string };
type QueuedJob = {
  repo: string;
  rc: RunnerRepoConfig;
  job: WorkflowJob;
  tier: number;
  createdAt: string;
};
type CachedList = { etag: string; items: unknown[] };

const byPriority = (a: QueuedJob, b: QueuedJob) =>
  a.tier - b.tier || a.createdAt.localeCompare(b.createdAt);

/** All run and job lookups share six slots, even when several repositories have a backlog. */
function limitRequests(
  io: Pick<RunnersIo, 'fetchJson'>,
  stop?: AbortSignal,
): RunnersIo['fetchJson'] {
  let free = 6;
  const waiting: (() => void)[] = [];
  return async (token, route, etag) => {
    if (free > 0) {
      free -= 1;
    } else {
      await new Promise<void>((resolve) => {
        waiting.push(resolve);
      });
    }
    try {
      stop?.throwIfAborted();
      return await io.fetchJson(token, route, etag);
    } finally {
      const wake = waiting.shift();
      if (wake) {
        wake();
      } else {
        free += 1;
      }
    }
  };
}

/** Discover the jobs that still need a runner, with push jobs first, oldest in each tier first. */
export function createRunnerQueue(
  io: Pick<RunnersIo, 'fetchJson'>,
  activeForRepo: (repo: string) => number,
) {
  let cache = new Map<string, CachedList>();

  return async (config: RunnersConfig, token: string, stop?: AbortSignal): Promise<QueuedJob[]> => {
    const fetchJson = limitRequests(io, stop);
    // Keep only routes revalidated this poll. A completed run takes its jobs and ETag with it.
    const current = new Map<string, CachedList>();
    async function list<T>(route: string, key: 'workflow_runs' | 'jobs'): Promise<T[]> {
      const previous = cache.get(route);
      const response = await fetchJson(token, route, previous?.etag);
      if (response.status === 304 && previous) {
        current.set(route, previous);
        return previous.items as T[];
      }
      const items = (response.data as globalThis.Record<string, unknown> | undefined)?.[key];
      if (response.status !== 200 || !globalThis.Array.isArray(items)) {
        throw new Error(`Invalid GitHub ${key} list`);
      }
      if (response.etag) {
        current.set(route, { etag: response.etag, items });
      }
      return items as T[];
    }

    async function forRepo(repo: string, rc: RunnerRepoConfig) {
      const root = `/repos/${repo}/actions/runs`;
      const runs = await list<WorkflowRun>(`${root}?per_page=30`, 'workflow_runs');
      const active = new Map<number, WorkflowRun>();
      for (const run of runs) {
        if (run.status === 'queued' || run.status === 'in_progress') {
          active.set(run.id, run);
        }
      }
      // Drain every request before the next poll, even if one run fails.
      const results = await Promise.allSettled(
        [...active.values()].map(async (run) => ({
          run,
          jobs: await list<WorkflowJob>(
            `${root}/${run.id}/jobs?filter=latest&per_page=100`,
            'jobs',
          ),
        })),
      );
      const allowed = new Set(rc.labels);
      const queued: QueuedJob[] = [];
      let inProgress = 0;
      for (const result of results) {
        if (result.status === 'rejected') {
          throw result.reason;
        }
        const { run, jobs } = result.value;
        for (const job of jobs) {
          if (job.labels.length === 0 || !job.labels.every((label) => allowed.has(label))) {
            continue;
          }
          if (job.status === 'in_progress') {
            inProgress += 1;
          } else if (job.status === 'queued') {
            queued.push({
              repo,
              rc,
              job,
              tier: run.event === 'push' ? 0 : 1,
              createdAt: job.created_at ?? run.created_at ?? '',
            });
          }
        }
      }
      queued.sort(byPriority);
      const unclaimedBooting = Math.max(0, activeForRepo(repo) - inProgress);
      return queued.slice(0, Math.max(0, queued.length - unclaimedBooting));
    }

    const queues = await Promise.all(
      Object.entries(config.repos).map(async ([repo, rc]) => {
        try {
          return await forRepo(repo, rc);
        } catch {
          // Transport errors may contain authorization headers. Never log their text.
          if (!stop?.aborted) {
            console.error(`runners poll ${repo}: could not read the GitHub queue`);
          }
          return [];
        }
      }),
    );
    cache = current;
    return queues.flat().toSorted(byPriority);
  };
}
