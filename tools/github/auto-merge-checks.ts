import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * The checks of a commit, as the merge gate reads them. The one-way-door tier
 * lists this file with auto-merge.ts, since a check read here decides a merge.
 * It is split out so that auto-merge.ts stays within its line budget.
 *
 * GitHub Actions runs the CI checks and reports a check run for each. Local CI
 * (apps/local-ci) runs the promoter's reruns on the
 * owner's machine, and posts a commit status for each with its `gh` login. The
 * gate trusts a check run of the GitHub Actions app and a status that this
 * login created, and for one check the newer of the two. A status is weaker
 * proof than a check run: any token of that login can post one, so it is only
 * as strong as the owner's own credentials. See decision record 0016.
 */

/** The app whose check runs count. */
export const actionsApp = 'github-actions';

/**
 * The login whose commit statuses count: `CLUTCH_CI_LOGIN`, else the `gh`
 * user. Local CI posts with the owner's `gh` login, so the default fits a
 * session on the same machine.
 */
export async function ciLogin(run: Run, env: Record<string, string | undefined> = process.env) {
  const configured = env['CLUTCH_CI_LOGIN']?.trim();
  return configured || (await Github.gh(run, 'api', 'user', '--jq', '.login'));
}

type Status = { id: number; context: string; state: string; creator: string | null; at: string };
type CheckRun = {
  name: string;
  status: string;
  conclusion: string | null;
  app: string | null;
  at: string;
};

/** What one piece of proof says about a check. */
export type Conclusion = 'success' | 'failure' | 'error' | 'pending' | 'skipped';

/** One piece of proof for a check, and when it was made. */
type Proof = { conclusion: Conclusion; at: string };

/** The conclusion of a commit status, in any case. */
export function statusConclusion(state: string): Conclusion {
  const lower = state.toLowerCase();
  return lower === 'success' || lower === 'failure' || lower === 'error' ? lower : 'pending';
}

/**
 * The conclusion of a check run, in any case. Only a success passes. A
 * skipped or neutral run ran nothing, so it proves nothing. A cancelled or
 * stale run is an error, and a run that has not ended is pending.
 */
export function runConclusion(status: string, conclusion: string | null): Conclusion {
  if (status.toLowerCase() !== 'completed') {
    return 'pending';
  }
  const lower = (conclusion ?? '').toLowerCase();
  if (lower === 'success') {
    return 'success';
  }
  if (lower === 'skipped' || lower === 'neutral') {
    return 'skipped';
  }
  return lower === 'cancelled' || lower === 'stale' ? 'error' : 'failure';
}

/** The newest of the trusted proofs of one check. On a tie, the later one in the list. */
export const newest = (proofs: ReadonlyArray<Proof>) =>
  proofs.toSorted((a, b) => (a.at ?? '').localeCompare(b.at ?? '')).at(-1);

/** Each line of `out` as JSON. */
const lines = <T>(out: string) =>
  out
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as T);

/**
 * The conclusion of each check in `names` on commit `sha`: the latest status
 * that `login` created, or the latest check run of the GitHub Actions app,
 * whichever is newer. A check with neither is `missing`. tools/sprig/checks.ts
 * reads the same proof for many commits at once, with these helpers.
 */
export async function checkConclusions(
  run: Run,
  repo: string,
  sha: string,
  names: string[],
  login: string,
) {
  const statuses = lines<Status>(
    await Github.gh(
      run,
      'api',
      '--paginate',
      `repos/${repo}/commits/${sha}/statuses?per_page=100`,
      '--jq',
      '.[] | {id, context, state, creator: .creator.login, at: .created_at}',
    ),
  );
  const runs = lines<CheckRun>(
    await Github.gh(
      run,
      'api',
      '--paginate',
      `repos/${repo}/commits/${sha}/check-runs?per_page=100`,
      '--jq',
      '.check_runs[] | {name, status, conclusion, app: .app.slug, at: (.completed_at // .started_at)}',
    ),
  );
  // A status from another login, or a check run of another app, is no proof.
  const proofs = (name: string): Proof[] => [
    ...statuses
      .filter((status) => status.creator === login && status.context === name)
      .toSorted((a, b) => a.id - b.id)
      .map((status) => ({ conclusion: statusConclusion(status.state), at: status.at })),
    ...runs
      .filter((check) => check.app === actionsApp && check.name === name)
      .map((check) => ({
        conclusion: runConclusion(check.status, check.conclusion),
        at: check.at,
      })),
  ];
  return Object.fromEntries(
    names.map((name) => [name, newest(proofs(name))?.conclusion ?? 'missing']),
  );
}
