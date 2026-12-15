import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/** The required status checks of `branch`. */
export async function requiredChecks(run: Run, repo: string, branch: string) {
  const out = await Github.gh(
    run,
    'api',
    `repos/${repo}/rules/branches/${branch}`,
    '--jq',
    '[.[] | select(.type == "required_status_checks") | .parameters.required_status_checks[].context]',
  );
  return [...new Set(JSON.parse(out) as string[])];
}

/**
 * The checks that verify a commit of `branch`: its required checks, and
 * `extra`, the checks of `sprig.main_checks` that run only after the merge.
 * The promoter judges main on these, and `pr merge` reports them.
 */
export async function mainChecks(
  run: Run,
  repo: string,
  branch: string,
  extra: ReadonlyArray<string>,
) {
  return [...new Set([...(await requiredChecks(run, repo, branch)), ...extra])];
}
