import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import type { Conclusion } from '@tools/github/auto-merge-checks';
import * as Github from '@tools/github/github';
import type { Run as Runner } from '@tools/github/stack';

/**
 * The checks of the commits that the promoter judges. GitHub Actions reports
 * a check run for each check of a push to main, and local CI posts a commit
 * status, with the owner's `gh` login, for each rerun and bisect step that the
 * promoter asks for. A check run of the GitHub Actions app and a status of that
 * login count, and for one check the newer of the two, as in
 * tools/github/auto-merge-checks.ts.
 *
 * The promoter reads every commit of its range in one GraphQL query, so a
 * tick every 30 seconds stays far under the API's rate limit. GraphQL gives
 * the latest status of each context and the latest check run of each name.
 * A status from another login, or a check run of another app, never turns a
 * commit green or red, so at worst the promoter waits.
 */

/** The state of one required check on one commit. */
type CheckState = 'success' | 'failure' | 'pending' | 'missing';

/** One required check: its state, and when local CI posted it. */
export type Check = { state: CheckState; at: string };

/** The required checks of one commit, by name. */
export type Checks = Record<string, Check>;

/** A commit is green when each required check passed, and red when one failed. */
export type Verdict = 'green' | 'red' | 'pending';

type Context = {
  __typename?: 'StatusContext';
  context: string;
  state: string;
  description?: string | null;
  createdAt: string;
  creator: { login: string } | null;
};

type Run = {
  __typename: 'CheckRun';
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
  checkSuite: { app: { slug: string } | null } | null;
};

/**
 * The state of a check for the promoter. Only a failure is red: the job ran
 * and failed. An error is no verdict: local CI posts it for a cancelled run
 * and for a fault of its own, such as Docker down or a secret it cannot read,
 * Actions reports one for a cancelled run, and a fault must never revert an
 * innocent landing. A skipped run proves nothing. Each leaves the commit
 * pending, and `sprig status` shows it.
 */
function stateOf(conclusion: Conclusion): CheckState {
  return conclusion === 'success' || conclusion === 'failure' ? conclusion : 'pending';
}

/** The query that reads the statuses and check runs of `shas`, one alias for each commit. */
function query(repo: string, shas: string[]) {
  const [owner, name] = repo.split('/');
  const fields =
    '__typename ... on StatusContext { context state createdAt creator { login } } ... on CheckRun { name status conclusion startedAt completedAt checkSuite { app { slug } } }';
  const commits = shas.map(
    (sha, index) =>
      `c${index}: object(oid: "${sha}") { ... on Commit { statusCheckRollup { contexts(first: 100) { nodes { ${fields} } } } } }`,
  );
  return `query { repository(owner: "${owner}", name: "${name}") { ${commits.join(' ')} } }`;
}

/**
 * One check of a commit: the latest status of its context when `login` posted
 * it, or the latest check run of the GitHub Actions app, whichever is newer.
 */
function checkOf(nodes: (Context | Run)[], name: string, login: string): Check {
  const status = nodes.findLast(
    (node): node is Context =>
      node.__typename !== 'CheckRun' && 'context' in node && node.context === name,
  );
  const runs = nodes.filter(
    (node): node is Run =>
      node.__typename === 'CheckRun' &&
      node.name === name &&
      node.checkSuite?.app?.slug === AutoMergeChecks.actionsApp,
  );
  const proof = AutoMergeChecks.newest([
    ...(status && status.creator?.login === login
      ? [{ conclusion: AutoMergeChecks.statusConclusion(status.state), at: status.createdAt }]
      : []),
    ...runs.map((check) => ({
      conclusion: AutoMergeChecks.runConclusion(check.status, check.conclusion),
      at: check.completedAt ?? check.startedAt ?? '',
    })),
  ]);
  return proof ? { state: stateOf(proof.conclusion), at: proof.at } : { state: 'missing', at: '' };
}

/** At most this many commits go in one query. */
const batch = 50;

/**
 * The required checks `names` of each commit in `shas`, counting only the
 * statuses that `login` posted.
 */
export async function readChecks(
  run: Runner,
  repo: string,
  shas: string[],
  names: string[],
  login: string,
) {
  const found = new Map<string, Checks>();
  for (let start = 0; start < shas.length; start += batch) {
    const part = shas.slice(start, start + batch);
    const out = await Github.gh(run, 'api', 'graphql', '-f', `query=${query(repo, part)}`);
    const { data } = JSON.parse(out) as {
      data: {
        repository: Record<
          string,
          { statusCheckRollup: { contexts: { nodes: (Context | Run)[] } } | null } | null
        >;
      };
    };
    const { repository } = data;
    for (const [index, sha] of part.entries()) {
      const nodes = repository[`c${index}`]?.statusCheckRollup?.contexts.nodes ?? [];
      found.set(sha, Object.fromEntries(names.map((name) => [name, checkOf(nodes, name, login)])));
    }
  }
  return found;
}

/** The verdict of a commit's required checks. A commit with no required checks is pending. */
export function verdictOf(checks: Checks): Verdict {
  const states = Object.values(checks).map((check) => check.state);
  if (states.includes('failure')) {
    return 'red';
  }
  return states.length > 0 && states.every((state) => state === 'success') ? 'green' : 'pending';
}

/** The failed checks of a commit, with when each failed. */
export function failedChecks(checks: Checks) {
  return Object.entries(checks)
    .filter(([, check]) => check.state === 'failure')
    .map(([name, check]) => ({ name, at: check.at }));
}

/**
 * The verdict of checks `jobs` posted after `since`: red when one failed,
 * green when all passed, and otherwise pending.
 */
export function verdictSince(checks: Checks, jobs: string[], since: string): Verdict {
  const fresh = jobs.map((job) => checks[job]).filter((check) => check && check.at > since);
  if (fresh.some((check) => check?.state === 'failure')) {
    return 'red';
  }
  return fresh.length === jobs.length && fresh.every((check) => check?.state === 'success')
    ? 'green'
    : 'pending';
}
