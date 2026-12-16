import * as Github from '@tools/github/github';
import * as Revert from '@tools/github/revert';
import type { Run } from '@tools/github/stack';

/**
 * Starting the revert of a merged pull request, with the session's own `gh`
 * login. `bun run pr revert <number>` starts one. Nothing starts one on its
 * own. The revert itself runs in tools/github/revert.ts. See
 * docs/contributing/operations/rollback.md#revert-a-merged-pull-request.
 */

/** Whether `pr` already carries the `revert` label, so its revert already started. */
async function revertStarted(run: Run, repo: string, pr: string) {
  const labels = await Github.must(run, [
    'gh',
    'api',
    `repos/${repo}/issues/${pr}/labels`,
    '--jq',
    '.[].name',
  ]);
  return labels.split('\n').includes('revert');
}

/**
 * Labels `pr` `revert`, says why on it, and opens its revert PR. A revert that
 * already started is not labeled again, and its revert branch is left alone.
 * Returns the revert PR's link, or nothing when no new PR opened.
 */
export async function startRevert(
  run: Run,
  options: {
    repo: string;
    pr: string;
    /** The comment on the PR: why it is reverted. */
    comment: string;
    log: (text: string) => void;
  },
) {
  const { repo, pr, comment, log } = options;
  if (!(await revertStarted(run, repo, pr))) {
    // The color and description match apps/cli/src/labels/compute.ts.
    await run([
      'gh',
      'label',
      'create',
      'revert',
      '--force',
      '--repo',
      repo,
      '--color',
      'e99695',
      '--description',
      'Revert this merged PR: bun run pr revert opens the revert PR',
    ]);
    // The REST issues endpoint adds a label to a PR. `gh pr edit` fails on
    // Projects (classic), which GitHub is retiring, so it does not add labels.
    await Github.must(run, [
      'gh',
      'api',
      '--method',
      'POST',
      `repos/${repo}/issues/${pr}/labels`,
      '-f',
      'labels[]=revert',
    ]);
    await Github.must(run, ['gh', 'pr', 'comment', pr, '--repo', repo, '--body', comment]);
  }
  const { code, url } = await Revert.runRevert(run, repo, await Revert.targetOf(run, repo, pr), {
    log,
  });
  if (code !== 0) {
    throw new Error(`The revert of #${pr} did not open a PR. Read the lines above.`);
  }
  return url;
}

/**
 * `pr revert <number>`: opens the revert PR of a merged PR from the default
 * branch, in a temporary worktree. The session then drives that PR to the
 * merge like any other. An open revert PR is reported, and no second one opens.
 */
export async function revert(run: Run, number: string) {
  const repo = await Github.must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  const branch = `revert/${number}`;
  const listed = JSON.parse(
    (await Github.must(run, [
      'gh',
      'pr',
      'list',
      '--state',
      'open',
      '--head',
      branch,
      '--json',
      'number,url',
    ])) || '[]',
  ) as { number: number; url: string }[];
  const open = listed[0];
  const url =
    open?.url ??
    (await startRevert(run, {
      repo,
      pr: number,
      comment: 'The session that owns this change started its revert with `bun run pr revert`.',
      log: console.log,
    }));
  if (!url) {
    console.log(`${branch} exists with no open PR. Delete the branch or open its PR by hand.`);
    return 1;
  }
  console.log(
    `${open ? `The revert of #${number} already started. ` : ''}The revert PR is ${url}. Babysit it, then run \`bun run pr merge ${url.split('/').at(-1)}\`.`,
  );
  return 0;
}
