import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import type { Step } from '@tools/github/auto-merge-rules';
import * as Github from '@tools/github/github';
import * as Stack from '@tools/github/stack';
import type { Run } from '@tools/github/stack';

/** Whether a comment on the PR holds `text`, such as a verdict marker. */
export async function hasMarker(run: Run, repo: string, pr: string, text: string) {
  const out = await Github.gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/issues/${pr}/comments`,
    '--jq',
    '.[].body',
  );
  return out.includes(text);
}

/**
 * Merges PR `pr.number` with a merge commit at `pr.head`, the commit that was
 * judged, as the session's `gh` user, and says so once in a comment with the
 * step. `--match-head-commit` makes GitHub refuse when the head moved since
 * the decision. As `pr merge --owner` does, it unlinks a linked GitHub stack
 * when GitHub asks for that, keeping the pin, and then points the next PR at
 * the default branch `pr.trunk`. See `mergeAtHead` in stack.ts.
 */
export async function mergeJudged(
  run: Run,
  repo: string,
  pr: { number: string; head: string; branch: string; trunk: string },
  step: Step,
  log: (line: string) => void,
) {
  const { number, head } = pr;
  await Stack.mergeAtHead(run, { repo, ...pr }, log);
  if (!(await hasMarker(run, repo, number, AutoMergeRules.enabledMarker(step, head)))) {
    const body = `${AutoMergeRules.enabledMarker(step, head)}\n**Auto-merge:** merged at ${head.slice(0, 7)}, at the step \`${step}\`, with every required check green.`;
    await Github.gh(run, 'pr', 'comment', number, '--body', body);
  }
}
