import * as Github from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import type { Run } from '@tools/github/stack';
import * as Status from '@tools/github/status';
import type { PrStatus, Rollup } from '@tools/github/status';

/**
 * `pr wait` and the wait in `pr merge`. Many sessions wait at once on one
 * GitHub login, so a wait reads little: the full status once at the start and
 * once at the end, and one GraphQL query in between, at most once a minute
 * and less often the longer it waits. See
 * .agents/skills/deliver/references/pull-requests.md#follow-a-pull-request-to-green.
 */

/** The first pause between two reads. Each pause doubles, up to `lastPause`. */
export const firstPause = 60_000;
export const lastPause = 300_000;

/** The head of the PR and the checks on it, in one query. */
const query = `query($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      headRefOid
      headRefName
      commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 100) { nodes {
        __typename
        ... on StatusContext { context state targetUrl }
        ... on CheckRun { name status conclusion detailsUrl }
      } } } } } }
    }
  }
}`;

type Light = {
  data: {
    repository: {
      pullRequest: {
        headRefOid: string;
        headRefName: string;
        commits: {
          nodes: {
            commit: { statusCheckRollup: { contexts: { nodes: Rollup[] } } | null };
          }[];
        };
      };
    };
  };
};

/** The head of PR `number`, and whether a check that holds the merge is still pending on it. */
async function lightRead(run: Run, number: string, required: ReadonlyArray<string>) {
  const out = await Github.must(run, [
    'gh',
    'api',
    'graphql',
    '-f',
    `query=${query}`,
    '-F',
    'owner={owner}',
    '-F',
    'repo={repo}',
    '-F',
    `number=${number}`,
  ]);
  const pr = (JSON.parse(out) as Light).data.repository.pullRequest;
  const rollup = pr.commits.nodes[0]?.commit.statusCheckRollup?.contexts.nodes ?? [];
  const { gate } = Status.gateChecks(rollup.map(Status.checkOf), required);
  return {
    head: pr.headRefOid,
    headRef: pr.headRefName,
    pending: gate.some((check) => check.state === 'pending'),
  };
}

/**
 * Right after a push, GitHub can still report the old head and its green
 * checks. A wait from a checkout holds until GitHub shows the commit that
 * the checkout has.
 */
const behindOf = (
  seen: { head: string; headRef: string },
  local?: { branch: string; sha: string },
) => local !== undefined && seen.headRef === local.branch && seen.head !== local.sha;

/**
 * Waits until no required check of the head is pending,
 * then returns the status. Exit code 0 when the PR is ready, 1 when a check
 * failed or it is not ready, 2 at the timeout. A check that is not required,
 * such as one that runs on main after the merge, is never waited for.
 */
export async function waitForChecks(
  run: Run,
  number: string,
  clock: Clock,
  options: { timeout: number; local?: { branch: string; sha: string } },
): Promise<{ status: PrStatus; code: number }> {
  const end = clock.now() + options.timeout;
  let status = await Status.prStatus(run, number);
  let waiting = status.counts.pending > 0 || behindOf(status, options.local);
  let pause = firstPause;
  while (waiting) {
    if (clock.now() >= end) {
      return { status: await Status.prStatus(run, number), code: 2 };
    }
    await clock.sleep(Math.min(pause, end - clock.now()));
    pause = Math.min(pause * 2, lastPause);
    const light = await lightRead(
      run,
      number,
      status.required.map((check) => check.name),
    );
    if (!light.pending && !behindOf(light, options.local)) {
      status = await Status.prStatus(run, number);
      waiting = status.counts.pending > 0 || behindOf(status, options.local);
    }
  }
  return { status, code: status.ready ? 0 : 1 };
}
