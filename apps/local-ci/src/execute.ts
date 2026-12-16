import os from 'node:os';

import type { Config, RepoConfig, readPrivate, readSecrets } from '@/config';
import type { Outcome, Target } from '@/plan';
import type { runJob } from '@/sandbox';

/** What one job needs from the service: the runners, the secrets readers and GitHub. */
export type JobIo = {
  api: (token: string, method: string, route: string, body?: unknown) => Promise<unknown>;
  runJob: typeof runJob;
  readSecrets: typeof readSecrets;
  readPrivate: typeof readPrivate;
};

/** Posts a `pending` status of `job` on the target's commit. A failed post is only a log line. */
export function poster(
  io: Pick<JobIo, 'api'>,
  token: string,
  repo: string,
  target: Target,
  job: string,
) {
  return async (state: 'pending', description: string) => {
    const status = { state, description, context: job };
    try {
      await io.api(token, 'POST', `/repos/${repo}/statuses/${target.sha}`, status);
    } catch (error) {
      console.log(`${target.key} ${job}: the status ${state} was not posted: ${String(error)}`);
    }
  };
}

/**
 * Runs one job in slot `at` inside its container on the cores of its CPU slot.
 * A fault of local CI itself gives an `error` outcome, and the job's log says why.
 */
export async function execute(
  io: JobIo,
  config: Config,
  token: string,
  request: {
    repo: string;
    target: Target;
    job: string;
    at: number;
    signal: AbortSignal;
    logFile: string;
    post: (state: 'pending', description: string) => Promise<void>;
  },
): Promise<Outcome> {
  const { repo, target, job, at, signal, logFile, post } = request;
  const rc: RepoConfig = config.repos[repo] ?? { checks: [], authors: [] };
  const limits = { ...config.defaults, ...rc.limits?.[job] };
  // Each slot owns its cores, so a job sees a machine of that size and no job takes another's.
  const width = Math.floor(os.availableParallelism() / config.max_jobs);
  try {
    const nxCache =
      config.nx_cache_url && config.nx_cache_token_file
        ? { url: config.nx_cache_url, token: io.readPrivate(config.nx_cache_token_file).trim() }
        : undefined;
    return await io.runJob({
      repo,
      target,
      job,
      limits,
      cpuset: `${at * width}-${at * width + Math.min(limits.cpus, width) - 1}`,
      overrides: config.action_overrides ?? {},
      image: config.image,
      cacheMode: rc.cache_mode ?? config.cache_mode ?? 'read-write',
      ...(config.docker_network === undefined ? {} : { dockerNetwork: config.docker_network }),
      ...(nxCache === undefined ? {} : { nxCache }),
      token: config.job_token_file ? io.readPrivate(config.job_token_file).trim() : token,
      secrets: io.readSecrets(repo),
      ...(rc.op_environment === undefined ? {} : { environment: rc.op_environment }),
      vars: rc.vars ?? {},
      logFile,
      signal,
      onStart: () => post('pending', 'Running on local CI'),
    });
  } catch (error) {
    console.log(`${target.key} ${job}: ${String(error)}`);
    return { state: 'error', description: 'Local CI could not run the job. Read its log.' };
  }
}
