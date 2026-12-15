import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';
import { sprigOf } from '@tools/sprig/config';

/**
 * The commit that tools/deploy.ts may deploy. It is the tip of the default
 * branch, or, with Sprig on, the tip of the verified branch, which the
 * promoter moves to each commit whose checks passed. Any older commit would
 * roll back newer work. See docs/contributing/operations/sprig.md.
 */

/** The verified branch and its tip when the clutch.yaml text `yaml` turns Sprig on, or null. */
async function verifiedTip(run: Run, root: string, yaml: string | null) {
  const sprig = sprigOf(yaml);
  if (!sprig) {
    return null;
  }
  const ref = `refs/remotes/origin/${sprig.verified}`;
  const fetched = await run([
    'git',
    '-C',
    root,
    'fetch',
    '--quiet',
    'origin',
    `+refs/heads/${sprig.verified}:${ref}`,
  ]);
  if (!fetched.ok) {
    return null;
  }
  const sha = await Github.must(run, [
    'git',
    '-C',
    root,
    'rev-parse',
    '--verify',
    `${ref}^{commit}`,
  ]);
  return { branch: sprig.verified, sha };
}

/**
 * The full commit of `sha` when it may deploy, or why not. With no `sha`, it
 * takes the verified tip when Sprig is on, and otherwise `tip`, the tip of
 * the default branch `branch`.
 */
export async function deployTarget(
  run: Run,
  options: {
    root: string;
    yaml: string | null;
    branch: string;
    tip: string;
    sha?: string | undefined;
  },
): Promise<{ commit: string } | { refusal: string }> {
  const { root, yaml, branch, tip, sha } = options;
  const verified = await verifiedTip(run, root, yaml);
  const commit =
    sha === undefined
      ? (verified?.sha ?? tip)
      : await Github.must(run, ['git', '-C', root, 'rev-parse', '--verify', `${sha}^{commit}`]);
  if (commit === tip) {
    return { commit };
  }
  if (commit === verified?.sha) {
    // The verified branch is only as good as its last push, so its tip must be
    // a commit of the default branch.
    const onTrunk = await run(['git', '-C', root, 'merge-base', '--is-ancestor', commit, tip]);
    return onTrunk.ok
      ? { commit }
      : {
          refusal: `origin/${verified.branch} (${commit.slice(0, 7)}) is not a commit of origin/${branch}, so it is not deployed. Move ${verified.branch} back onto ${branch}, or let the promoter move it.`,
        };
  }
  const tips = verified
    ? `neither the tip of origin/${branch} (${tip.slice(0, 7)}) nor the tip of origin/${verified.branch} (${verified.sha.slice(0, 7)})`
    : `not the tip of origin/${branch} (${tip.slice(0, 7)})`;
  return {
    refusal: `${sha} is ${tips}, so it is not deployed: it would roll back newer work. Deploy the tip with \`bun tools/deploy.ts deploy\`.`,
  };
}
