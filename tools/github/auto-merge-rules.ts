import * as BotRule from '@tools/github/bot-rule';
import * as BranchPrefix from '@tools/github/branch-prefix';
import { Option } from 'effect';

/**
 * The rules of auto-merge, without any GitHub call: the steps, the kinds of
 * pull request, the reasons a PR may not merge, and the comments the judge
 * posts. tools/github/auto-merge.ts gathers the facts and acts on them.
 */

/** Maintenance branch prefixes opened by scheduled security passes. */
const maintenanceBranches = ['security/'];

/** The branch of a scheduled pass: `security/YYYY-MM-DD` or `gardening/YYYY-MM-DD`, with an optional suffix. */
const scheduledBranch = /^(?:security|gardening)\/\d{4}-\d{2}-\d{2}(?:[-/]|$)/u;

/**
 * Whether the branch is a scheduled maintenance pass's: `security/YYYY-MM-DD`
 * or `gardening/YYYY-MM-DD`. The session that opened it babysits it. A
 * gardening PR still merges only by the bot rule.
 */
export const isScheduledBranch = (headRefName: string) => scheduledBranch.test(headRefName);

export const modes = ['off', 'dry-run', 'on'] as const;
export type Mode = (typeof modes)[number];

/** How far auto-merge reaches, in order. Each step takes the PRs of the steps before it. */
export const steps = ['bots', 'low', 'medium'] as const;
export type Step = (typeof steps)[number];

/** The step after `step`, which an `on` run calibrates. The last step calibrates itself. */
export const nextStep = (step: Step): Step =>
  Option.getOrThrow(Option.fromUndefinedOr(steps[Math.min(steps.indexOf(step) + 1, 2)]));

/** Whether an `on` run is at the last step, which has no next step to calibrate, so it posts no dry-run comment. */
export const lastStepOn = (mode: Mode, step: Step) => mode === 'on' && nextStep(step) === step;

/** `owner` is the login whose approval of a head lets it merge at any tier. */
export type Config = {
  mode: Mode;
  step: Step;
  owner?: string;
  branchPrefix?: string;
  /** `sprig.main_checks`: the checks beside the required ones that verify main, and hold merges while red. */
  mainChecks?: string[];
};

export type Pr = {
  state: string;
  isDraft: boolean;
  baseRefName: string;
  headRefName: string;
  headRefOid: string;
  author: { login: string; is_bot: boolean };
};

/** The facts a verdict needs. */
export type Facts = {
  pr: Pr;
  /** The local CI login, which opens revert PRs in the session. */
  trusted?: string;
  defaultBranch: string;
  tier: string;
  /** Each required check, with the conclusion of its latest run, `pending` or `missing`. */
  checks: Record<string, string>;
  /** The conclusions of the native journey jobs that ran on the head. */
  native: Record<string, string>;
  /** Why the PR weakens a journey or a budget, from `weakerJourneys`. */
  weakerJourneys: string[];
  /**
   * Each one-way change that the contract snapshot of the head names under
   * `breaks`, when the PR's own diff changes `contract.json`. The owner agrees
   * to a break, so each one holds the PR for the owner, whatever its risk tier.
   */
  breaks: string[];
  /**
   * Why the PR is a major change, from `majorChange`: a title with `!`, or a
   * changeset in its diff that names a major bump. The owner signs off a major
   * change, so it holds the PR for the owner, whatever its risk tier.
   */
  major: string[];
  /** Why a bot PR fails its bot rule: a diff that is more than a version, or a revert that may not merge. Empty for an agent PR. */
  botProblems: string[];
  /** Each required check that failed on the default branch's latest commit. */
  mainRed: string[];
  /**
   * Whether `automerge.owner` approved the head commit, and gave no later
   * review that asks for changes. The owner's approval is the review that a
   * one-way-door PR waits for, so it lifts the tier, a weaker journey, a
   * contract break and a major change.
   * The checks, a draft, the base and a red main still hold the PR.
   */
  ownerApproved: boolean;
  /** The repository's configured agent branch prefix (e.g. `shop/shop-`), defaulting to `clutch/cl-`. */
  branchPrefix?: string;
};

/**
 * Whether the PR is an agent's: its head branch starts with `branchPrefix`
 * (or a maintenance prefix such as `security/`), or a bot opened it. A session
 * opens each agent PR as the user, so the branch decides. A PR on a known
 * bot's branch is never an agent's.
 */
export function isAgentPr(
  pr: Pick<Pr, 'headRefName' | 'author'>,
  branchPrefix = BranchPrefix.defaultBranchPrefix,
) {
  return (
    BotRule.botKind(pr.headRefName) === null &&
    (pr.headRefName.startsWith(branchPrefix) ||
      maintenanceBranches.some((prefix) => pr.headRefName.startsWith(prefix)) ||
      pr.author.is_bot)
  );
}

/**
 * Why the PR is neither an agent's nor a bot's, or nothing. A revert PR opens
 * in the session with the local CI login, `trusted`, so that login may author
 * one, and so may a scheduled gardening pass open its `gardening/YYYY-MM-DD`
 * PR. Either still passes its bot rule. That proof is only as strong as the
 * login's own credentials.
 */
export function kindProblem(
  pr: Pr,
  trusted?: string,
  branchPrefix = BranchPrefix.defaultBranchPrefix,
) {
  const bot = BotRule.botKind(pr.headRefName);
  const byTrusted = trusted !== undefined && pr.author.login === trusted;
  if (
    byTrusted &&
    (bot === 'revert' || (bot === 'gardening' && isScheduledBranch(pr.headRefName)))
  ) {
    return null;
  }
  if (bot) {
    return pr.author.is_bot ? null : `The author of the ${bot} branch is not a bot.`;
  }
  return isAgentPr(pr, branchPrefix)
    ? null
    : `A person opened this pull request from a branch that is not an agent branch. Open it from a \`${branchPrefix}NNN-<slug>\` branch with \`bun run pr open\`.`;
}

/**
 * Why a revert PR may not merge without a person. It may when auto-merge merged
 * the PR it reverts, and its own risk tier is low or medium. `wasAutoMerged`
 * asks GitHub whether auto-merge merged a PR, so this file makes no GitHub call.
 */
export async function revertProblems(
  headRefName: string,
  tier: string,
  wasAutoMerged: (pr: string) => Promise<boolean>,
) {
  const reverted = BotRule.revertedPr(headRefName);
  if (!reverted) {
    return ['The branch does not name the reverted pull request.'];
  }
  const problems: string[] = [];
  if (!(await wasAutoMerged(reverted))) {
    problems.push(`#${reverted} was not merged by auto-merge, so a person merges its revert.`);
  }
  if (tier !== 'low' && tier !== 'medium') {
    problems.push(`The risk tier is ${tier}, not low or medium.`);
  }
  return problems;
}

/** Why the PR's kind and tier are not in reach at `step`. */
function stepProblems(facts: Facts, step: Step): string[] {
  const { pr, tier, botProblems } = facts;
  if (!isAgentPr(pr, facts.branchPrefix)) {
    return botProblems;
  }
  if (facts.ownerApproved) {
    return [];
  }
  if (step === 'bots') {
    return ['Agent PRs auto-merge from the step low. The step is bots.'];
  }
  const reach = step === 'low' ? ['low'] : ['low', 'medium'];
  return reach.includes(tier) ? [] : [`The risk tier is ${tier}, not ${reach.join(' or ')}.`];
}

/** The reasons the pull request may not merge without a person at `step`. None means it may. */
export function blockers(facts: Facts, step: Step): string[] {
  const { pr, defaultBranch, checks, mainRed } = facts;
  const reasons: string[] = [];
  if (pr.state !== 'OPEN') {
    reasons.push(`The pull request is ${pr.state.toLowerCase()}.`);
  }
  if (pr.isDraft) {
    reasons.push('The pull request is a draft.');
  }
  if (pr.baseRefName !== defaultBranch) {
    reasons.push(`The base is ${pr.baseRefName}, not ${defaultBranch}. A stacked PR waits.`);
  }
  const kind = kindProblem(pr, facts.trusted, facts.branchPrefix);
  if (kind) {
    reasons.push(kind);
  } else {
    reasons.push(...stepProblems(facts, step));
  }
  for (const [name, conclusion] of Object.entries(checks)) {
    if (conclusion !== 'success') {
      reasons.push(`The required check ${name} is ${conclusion}.`);
    }
  }
  for (const [name, conclusion] of Object.entries(facts.native)) {
    if (!['success', 'skipped', 'missing'].includes(conclusion)) {
      reasons.push(`The native journey ${name} is ${conclusion}.`);
    }
  }
  if (!facts.ownerApproved) {
    for (const reason of facts.weakerJourneys) {
      reasons.push(`A journey gets weaker, so the owner decides: ${reason}`);
    }
    for (const name of facts.breaks) {
      reasons.push(`The contract snapshot names the break ${name}. The owner agrees to a break.`);
    }
    if (facts.major.length > 0) {
      reasons.push(
        `The change is major: ${facts.major.join(', and ')}. The owner signs off a major change.`,
      );
    }
  }
  // A revert is how a red main turns green, so the red main does not hold it.
  if (BotRule.botKind(pr.headRefName) !== 'revert') {
    for (const name of mainRed) {
      reasons.push(
        `The check ${name} is red on ${defaultBranch}. Nothing merges until it is green.`,
      );
    }
  }
  return reasons;
}

/**
 * The verdict that a run prints: whether the PR would auto-merge at `step`, and
 * the reasons when it would not.
 */
export function verdictText(reasons: string[], step: Step, ownerApproved = false) {
  const approved = ownerApproved ? ' The owner approved this head.' : '';
  return reasons.length > 0
    ? `Would not auto-merge at the step ${step}:\n${reasons.map((reason) => `- ${reason}`).join('\n')}`
    : `Would auto-merge at the step ${step}.${approved}`;
}

/** Marks the dry-run comment for one head commit, so a rerun does not repeat it. */
export const marker = (sha: string) => `<!-- automerge-dry-run:${sha} -->`;

/**
 * Marks the comment that says auto-merge is enabled for one head commit, and
 * at which step. The release bot posts it, so `clutch metrics` trusts it only
 * from a bot login, and counts each merge with no human action by its step.
 */
export const enabledMarker = (step: Step, sha: string) =>
  `<!-- automerge-enabled:${step}:${sha} -->`;

/** The line that asks the owner for the reaction that `clutch metrics` counts. */
export const reactionRequest = 'Owner: react 👍 if you agree with this verdict, or 👎 if not.';

/**
 * The dry-run comment: the verdict, the facts or the reasons behind it, and
 * the reaction request. `reasons` is empty when the PR would auto-merge.
 */
export function dryRunComment(facts: Facts, reasons: string[], step: Step) {
  const sha = facts.pr.headRefOid.slice(0, 7);
  const details =
    reasons.length > 0
      ? reasons.map((reason) => `- ${reason}`)
      : [
          `- Risk tier: \`${facts.tier}\``,
          `- Branch: \`${facts.pr.headRefName}\` into \`${facts.defaultBranch}\``,
          `- Required checks green: ${Object.keys(facts.checks)
            .map((name) => `\`${name}\``)
            .join(', ')}`,
          ...(facts.breaks.length > 0
            ? [
                `- Contract breaks the owner agreed to: ${facts.breaks.map((name) => `\`${name}\``).join(', ')}`,
              ]
            : []),
          ...(facts.major.length > 0
            ? [`- Major change the owner approved: ${facts.major.join(', and ')}`]
            : []),
        ];
  return [
    marker(facts.pr.headRefOid),
    `**Auto-merge dry run:** this pull request ${reasons.length > 0 ? 'would not' : 'would'} auto-merge at ${sha}.`,
    '',
    `At the step \`${step}\`:`,
    '',
    ...details,
    '',
    reactionRequest,
  ].join('\n');
}

/**
 * Why the dry run gives no verdict yet, or nothing when it can give one. A
 * verdict needs an open, ready agent PR whose required checks have all
 * finished, since the marker allows one verdict for each head commit.
 */
export function noVerdictYet({ pr, checks, branchPrefix }: Facts) {
  if (pr.state !== 'OPEN' || pr.isDraft || !isAgentPr(pr, branchPrefix)) {
    return 'The pull request is not an open, ready agent PR.';
  }
  const waiting = Object.entries(checks)
    .filter(([, conclusion]) => conclusion === 'pending' || conclusion === 'missing')
    .map(([name]) => name);
  return waiting.length > 0 ? `Waiting for ${waiting.join(', ')} to finish.` : undefined;
}
