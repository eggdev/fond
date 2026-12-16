import * as Babysit from '@tools/github/babysit';
import type { OwnerCheck } from '@tools/github/babysit';
import * as BabysitAnswer from '@tools/github/babysit-answer';
import type { Item } from '@tools/github/babysit-log';
import * as BabysitRead from '@tools/github/babysit-read';
import type { Run } from '@tools/github/stack';
import * as Status from '@tools/github/status';
import type { PrStatus } from '@tools/github/status';

/**
 * The owner comes last. While a check fails or runs or the branch conflicts,
 * a head may still change, so the
 * session does not ask. When only the owner's approval is left, it asks in its
 * own thread. No step requests a review on the PR. See
 * .agents/skills/deliver/SKILL.md#ask-the-owner.
 */

/** Whether the owner's approval is all that is left. */
export function onlyOwnerLeft(
  status: Pick<PrStatus, 'counts' | 'mergeable' | 'mergeState' | 'ready'>,
  approved: boolean,
  /** A thread or comment still needs a round, or the last round is stuck. */
  workLeft = false,
  /** The last round left a thread or comment for the owner. */
  waitingOwner = false,
) {
  const held = !status.ready && status.mergeState === 'BLOCKED';
  return (
    !approved &&
    (held || waitingOwner) &&
    status.counts.fail === 0 &&
    status.counts.pending === 0 &&
    status.mergeable === 'MERGEABLE' &&
    !workLeft
  );
}

/**
 * What only the owner can settle while work is still open: a failed check
 * that the round left for them, or a blocking finding that no one could fix.
 * These do not wait for the checks to pass, since nothing else can clear them.
 */
export function decisionsNow(items: ReadonlyArray<Item>) {
  return items.filter(
    (item) =>
      item.decision === 'owner' &&
      item.reason !== BabysitAnswer.unanswered &&
      (item.kind === 'check' || item.reason.startsWith(BabysitAnswer.blockingOnlyFix)),
  );
}

/** Reads PR `number`, and says whether only the owner is left. */
export async function ownerLeft(run: Run, repo: string, owner: string, number: number) {
  const [status, state] = await Promise.all([
    Status.prStatus(run, String(number)),
    BabysitRead.readPr(run, repo, number, owner),
  ]);
  const next = Babysit.plan(state, new Date().toISOString());
  const workLeft =
    next.threads.length > 0 ||
    next.comments.length > 0 ||
    state.log.rounds.at(-1)?.outcome === 'stuck';
  const waitingOwner = state.log.rounds.at(-1)?.outcome === 'waiting-owner';
  return onlyOwnerLeft(status, state.approved, workLeft, waitingOwner);
}

/**
 * What the owner needs to decide on each check that needs the owner now: the
 * failed run, the failing test when the log has it, and each fix with its
 * reason. The plan step and the `--stuck` ask print the same text.
 */
export function ownerEvidence(checks: ReadonlyArray<OwnerCheck>) {
  return checks.map((check) => {
    const test = check.test ? `, failing test ${check.test}` : '';
    const fixes = check.fixes.map((f) => `\`${f.pushed.slice(0, 7)}\`: ${f.reason}`);
    return `${check.name} needs the owner now. Failed run: ${check.url || 'no link'}${test}. Fixes tried: ${fixes.join('; ')}.`;
  });
}

/** How a round tells the session to reach the owner. */
const askInThread =
  "Ask in this session's thread with the question tool, in the fixed form of .agents/skills/deliver/SKILL.md#ask-the-owner";

/** What the session must ask the owner, when anything. */
export function ownerAsk(input: {
  repo: string;
  number: string;
  stuck: boolean;
  left: boolean;
  now: ReadonlyArray<Pick<Item, 'ref'>>;
}) {
  if (input.stuck) {
    return `${askInThread}.`;
  }
  if (input.left) {
    return `Only the owner is left. ${askInThread}, with this link: https://github.com/${input.repo}/pull/${input.number}. Once they agree, run \`bun run pr merge ${input.number} --owner\`.`;
  }
  if (input.now.length > 0) {
    return `${input.now.map((item) => item.ref).join(', ')} need the owner now. ${askInThread}.`;
  }
  return null;
}
