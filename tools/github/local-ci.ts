import { homedir } from 'node:os';
import path from 'node:path';

/**
 * Where local CI (apps/local-ci) keeps its records on the machine that runs
 * it. Tools read them as evidence that GitHub alone cannot give.
 */

/** Local CI's job logs: `$XDG_STATE_HOME/local-ci/logs`, as apps/local-ci writes them. */
export function logRoot(env: Record<string, string | undefined> = process.env) {
  return path.join(env['XDG_STATE_HOME'] || path.join(homedir(), '.local/state'), 'local-ci/logs');
}

/** The log of check `check` on commit `sha` of `repo`. */
export const logOf = (root: string, repo: string, sha: string, check: string) =>
  path.join(root, repo.replace('/', '__'), sha, `${check}.log`);
