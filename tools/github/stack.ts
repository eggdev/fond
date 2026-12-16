import * as Github from '@tools/github/github';
import type { Clock } from '@tools/github/github';

export type Result = { ok: boolean; out: string; err: string };

/**
 * Runs a command. `inherit` shows its output as it runs, for a push that runs
 * the hooks. `env` adds variables, such as another `GH_TOKEN` for one call.
 * `cwd` runs it in another folder than the repository root.
 */
export type Run = (
  command: string[],
  options?: { inherit?: boolean; env?: Record<string, string>; cwd?: string },
) => Promise<Result>;

/** The `gh` version that `mise.toml` pins, such as `2.103.3`. */
export function pinnedGh(miseToml: string) {
  return /^\s*gh\s*=\s*"([^"]+)"/mu.exec(miseToml)?.[1];
}

/** The version in the output of `gh --version`. */
export function ghVersion(output: string) {
  return /gh version (\d+\.\d+\.\d+)/u.exec(output)?.[1];
}

export type OpenPr = { number: number; base: string };

/**
 * The open PRs above `head`, from the one just above it to the top. Each one's
 * base is the head of the one below it.
 */
export async function stackAbove(
  head: string,
  prWithBase: (branch: string) => Promise<{ number: number; head: string } | undefined>,
  found: number[] = [],
): Promise<number[]> {
  if (found.length >= 20) {
    throw new Error(`The stack is deeper than 20 PRs above ${head}. Check the PR bases.`);
  }
  const pr = await prWithBase(head);
  return pr ? stackAbove(pr.head, prWithBase, [...found, pr.number]) : found;
}

/**
 * The open PRs under `base`, from the bottom of the stack up, and `root`, the
 * branch that the bottom one targets. Each one's head is the base of the one
 * above it. The chain ends at the default branch, or at a branch that no open
 * PR has as its head, such as the branch of a PR that already merged.
 */
export async function openBelow(
  base: string,
  defaultBranch: string,
  openWithHead: (branch: string) => Promise<OpenPr | undefined>,
  above: number[] = [],
): Promise<{ below: number[]; root: string }> {
  if (base === defaultBranch) {
    return { below: above, root: base };
  }
  if (above.length >= 20) {
    throw new Error(`The stack is deeper than 20 PRs at ${base}. Check the PR bases.`);
  }
  const pr = await openWithHead(base);
  return pr
    ? openBelow(pr.base, defaultBranch, openWithHead, [pr.number, ...above])
    : { below: above, root: base };
}

/** Why `pr merge` refuses PR `number`, which sits on the open PR `bottom` or on a chain above it. */
const notBottom = (number: string, bottom: number, trunk: string) =>
  `#${number} is not the bottom of its stack: #${bottom} is. Merge #${bottom} first with \`bun run pr merge ${bottom}\`. Each merge points the next PR at ${trunk}, so the stack merges from the bottom up.`;

/**
 * Makes PR `number`, whose base `base` is not the default branch `trunk`, the
 * bottom of its stack on `trunk`, or refuses it. A PR with an open PR below it
 * is refused, with the bottom PR to merge first. A PR whose base has no open
 * PR and sits wholly in `trunk`, as the branch of a merged PR does, is pointed
 * at `trunk`. Then it waits until GitHub works out whether the PR merges.
 */
export async function ontoTrunk(
  run: Run,
  pr: { number: string; base: string; trunk: string },
  timing: { clock: Clock; timeout: number; interval: number },
) {
  const { number, base, trunk } = pr;
  const { below } = await openBelow(base, trunk, (head) => Github.prWithHead(run, head));
  const [bottom] = below;
  if (bottom !== undefined) {
    throw new Error(notBottom(number, bottom, trunk));
  }
  const ahead = await Github.must(run, [
    'gh',
    'api',
    `repos/{owner}/{repo}/compare/${trunk}...${base}`,
    '--jq',
    '.ahead_by',
  ]);
  if (ahead !== '0') {
    throw new Error(
      `#${number} targets ${base}, which has no open PR and is not in ${trunk}. Open or merge the PR of ${base} first.`,
    );
  }
  await Github.must(run, ['gh', 'pr', 'edit', number, '--base', trunk]);
  console.log(
    `#${number} targeted ${base}, which ${trunk} already holds. It now targets ${trunk}.`,
  );
  const end = timing.clock.now() + timing.timeout;
  const view = ['gh', 'pr', 'view', number, '--json', 'mergeable', '--jq', '.mergeable'];
  while ((await Github.must(run, view)) === 'UNKNOWN' && timing.clock.now() < end) {
    await timing.clock.sleep(timing.interval);
  }
}

/** What GitHub answers when it refuses a plain merge of a PR in a linked stack. */
const stackRefusal = /part of a stack/iu;

/**
 * Unlinks the GitHub stack that holds PR `number`, with the Stacks API that
 * `gh stack unstack` calls. GitHub keeps every branch, every PR and every base,
 * so the stack stays a plain chain of bases.
 */
async function unstack(run: Run, repo: string, number: string, log: (line: string) => void) {
  const stack = await Github.must(run, [
    'gh',
    'api',
    `repos/${repo}/pulls/${number}`,
    '--jq',
    '.stack.number // empty',
  ]);
  if (!stack) {
    throw new Error(`GitHub refuses #${number} as part of a stack, but reports no stack on it.`);
  }
  await Github.must(run, [
    'gh',
    'api',
    '--method',
    'POST',
    `repos/${repo}/stacks/${stack}/unstack`,
  ]);
  log(`Unlinked GitHub stack ${stack}, so #${number} merges plainly at its checked head.`);
}

/**
 * Points each open PR on `branch`, the head of a merged PR, at `trunk`. The
 * repository keeps a merged branch, so GitHub retargets nothing. The merge has
 * happened by then, so a failure is only a note: `pr merge` points a PR whose
 * base is already in the default branch at it before the merge.
 */
async function retargetAbove(run: Run, branch: string, trunk: string, log: (line: string) => void) {
  const list = await run([
    'gh',
    'pr',
    'list',
    '--state',
    'open',
    '--base',
    branch,
    '--json',
    'number',
  ]);
  if (!list.ok) {
    log(
      `Could not list the PRs on ${branch}: ${list.err || list.out}. \`bun run pr merge\` points each one at ${trunk} before its merge.`,
    );
    return;
  }
  for (const { number } of JSON.parse(list.out.trim() || '[]') as { number: number }[]) {
    const edited = await run(['gh', 'pr', 'edit', String(number), '--base', trunk]);
    log(
      edited.ok
        ? `Pointed #${number} at ${trunk}.`
        : `Could not point #${number} at ${trunk}: ${edited.err || edited.out}. \`bun run pr merge ${number}\` points it there before its merge.`,
    );
  }
}

/**
 * Merges PR `number` of `repo` with a merge commit pinned to `head`, the
 * checked commit: `--match-head-commit` makes GitHub refuse when the head moved
 * since the check. `branch` is the PR's head branch and `trunk` the default
 * branch.
 *
 * GitHub refuses a plain merge of any PR in a linked stack, the bottom one
 * too. It merges a linked PR only through its asynchronous merge API, which
 * does not pin the head and rebases the branches above, so this never calls
 * it. On that refusal it unlinks the stack and merges again with the same pin.
 * After the merge it points each PR on `branch` at `trunk`. The rest of the
 * stack stays a plain chain of bases and is never linked again: a linked stack
 * would refuse the next plain merge the same way.
 */
export async function mergeAtHead(
  run: Run,
  pr: { repo: string; number: string; head: string; branch: string; trunk: string },
  log: (line: string) => void,
) {
  const { repo, number, head, branch, trunk } = pr;
  const command = ['gh', 'pr', 'merge', number, '--merge', '--match-head-commit', head];
  let merged = await run(command);
  if (!merged.ok && stackRefusal.test(`${merged.err}${merged.out}`)) {
    await unstack(run, repo, number, log);
    merged = await run(command);
  }
  if (!merged.ok) {
    throw new Error(`gh pr merge ${number} failed: ${merged.err || merged.out}`);
  }
  await retargetAbove(run, branch, trunk, log);
}
