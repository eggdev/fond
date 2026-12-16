import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { Config } from '@/config';
import * as ModConfig from '@/config';

const commitId = /^[0-9a-f]{40}$/u;
const jobName = /^[\w.-]+$/u;

/** The suffix of a request file that the service has accepted and reset its results for. */
export const acceptedSuffix = '.accepted';

/** One `local-ci test` request: run `jobs` (or every main check) at `sha` as a push. */
export type TestRequest = { file: string; repo: string; sha: string; jobs: string[] };

/**
 * Leaves a request for the service to test one default-branch commit. The file
 * appears whole, so a poll never reads half of it.
 */
export async function writeTestRequest(
  stateDir: string,
  repo: string,
  sha: string,
  jobs: ReadonlyArray<string>,
) {
  const id = sha.toLowerCase();
  if (!/^[\w.-]+\/[\w.-]+$/u.test(repo)) {
    throw new Error(`${JSON.stringify(repo)} is not <owner>/<repo>`);
  }
  if (!commitId.test(id)) {
    throw new Error(`${JSON.stringify(sha)} is not a full commit id of 40 hex characters`);
  }
  const odd = jobs.find((job) => !jobName.test(job));
  if (odd !== undefined) {
    throw new Error(`${JSON.stringify(odd)} is not a job name`);
  }
  const dir = path.join(stateDir, 'test');
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${id.slice(0, 12)}-${crypto.randomUUID().slice(0, 8)}`;
  await writeFile(path.join(dir, `.${name}.tmp`), [repo, id, ...jobs].join(' '));
  await rename(path.join(dir, `.${name}.tmp`), path.join(dir, name));
  return id;
}

function refusal(config: Config, repo: string, sha: string, jobs: string[]) {
  if (!commitId.test(sha)) {
    return 'its commit id is not 40 hex characters';
  }
  const checks = config.repos[repo]?.main?.checks;
  if (!checks) {
    return `${JSON.stringify(repo)} has no main checks in config`;
  }
  const stray = jobs.find((job) => !checks.includes(job));
  return stray === undefined ? null : `${JSON.stringify(stray)} is not a main check`;
}

/**
 * Reads each new `local-ci test` file in `dir`. A malformed request, or one for a
 * repository without `main.checks` or for a job outside them, is refused here.
 */
export async function readTestRequests(
  dir: string,
  config: Config,
  known: ReadonlyMap<string, TestRequest>,
) {
  const fresh: TestRequest[] = [];
  const names = existsSync(dir) ? readdirSync(dir).toSorted() : [];
  for (const file of names.filter((name) => !name.startsWith('.') && !known.has(name))) {
    const [repo = '', sha = '', ...jobs] = readFileSync(path.join(dir, file), 'utf-8')
      .trim()
      .split(/\s+/u);
    const why = refusal(config, repo, sha, jobs);
    if (why) {
      console.log(`${repo} ${sha}: test request refused, because ${why}.`);
      await rm(path.join(dir, file));
      continue;
    }
    const checks = config.repos[repo]?.main?.checks ?? [];
    fresh.push({ file, repo, sha, jobs: jobs.length > 0 ? [...new Set(jobs)] : checks });
  }
  return fresh;
}

/**
 * Whether `sha` is in the history of `branch` in the service's mirror. An
 * unknown commit or branch is not.
 */
export async function isAncestor(
  repo: string,
  sha: string,
  branch: string,
  mirror = path.join(ModConfig.paths.cache, 'mirrors', `${repo}.git`),
) {
  const run = Bun.spawn(
    ['git', '-C', mirror, 'merge-base', '--is-ancestor', sha, `refs/heads/${branch}`],
    { stdin: 'ignore', stdout: 'ignore', stderr: 'ignore' },
  );
  return (await run.exited) === 0;
}
