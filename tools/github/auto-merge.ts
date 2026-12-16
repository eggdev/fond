import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import * as AutoMergeEnable from '@tools/github/auto-merge-enable';
import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import type { Config, Facts, Mode, Pr, Step } from '@tools/github/auto-merge-rules';
import * as BotRule from '@tools/github/bot-rule';
import type { ChangedFile } from '@tools/github/bot-rule';
import * as BranchPrefix from '@tools/github/branch-prefix';
import * as ContractBreaks from '@tools/github/contract-breaks';
import * as Github from '@tools/github/github';
import * as MainChecks from '@tools/github/main-checks';
import * as MajorChange from '@tools/github/major-change';
import * as Revert from '@tools/github/revert';
import * as SprigConfig from '@tools/github/sprig-config';
import type { Run } from '@tools/github/stack';

/**
 * Decides whether a pull request may merge without a person, and acts on
 * `automerge` in clutch.yaml. `step` sets how far auto-merge reaches: `bots`
 * takes Renovate and gardening PRs that pass the bot rule, `low` also takes
 * low-risk agent PRs, and `medium` also takes medium-risk ones. `on` merges
 * each PR that may merge, as the session's `gh` user, and never while a
 * check of main (a required check or one of `sprig.main_checks`) is red on
 * the default branch, except for a revert. `dry-run`
 * and `on` comment a verdict once for each head commit of an agent PR, so the
 * owner can grade it: at the step for `dry-run`, and at the next step for
 * `on`. `off` only prints. The approval of `automerge.owner` on the head lifts
 * the tier, a weaker journey and a contract break, so a PR that waits for the
 * owner merges once they approve.
 *
 * `bun run pr merge` runs the judge in the session. It reads clutch.yaml and
 * the guardrail list from the default branch with `git show`, so a pull
 * request cannot change the settings that judge it. The judge's code and
 * `.clutch/risk.yaml` still come from the session's checkout, which is weaker
 * than the workflow that ran from the base checkout. See
 * .agents/skills/deliver/references/pull-requests.md#auto-merge.
 */

/** `git show origin/<trunk>:<file>`, or undefined when the default branch has no such file. */
async function onTrunk(run: Run, trunk: string, file: string) {
  const shown = await run(['git', 'show', `origin/${trunk}:${file}`]);
  return shown.ok ? shown.out : undefined;
}

/** `automerge` in clutch.yaml. A project without it is `off`, and the step defaults to `bots`. */
function parseConfig(text: string | undefined): Config {
  const config = (text ? Bun.YAML.parse(text) : {}) as Record<string, unknown> | null;
  const automerge = (config?.['automerge'] ?? {}) as {
    mode?: unknown;
    step?: unknown;
    owner?: unknown;
  };
  const mode = automerge.mode ?? 'off';
  const step = automerge.step ?? 'bots';
  if (!(AutoMergeRules.modes as ReadonlyArray<unknown>).includes(mode)) {
    throw new Error(
      `clutch.yaml: automerge.mode must be one of ${AutoMergeRules.modes.join(', ')}.`,
    );
  }
  if (!(AutoMergeRules.steps as ReadonlyArray<unknown>).includes(step)) {
    throw new Error(
      `clutch.yaml: automerge.step must be one of ${AutoMergeRules.steps.join(', ')}.`,
    );
  }
  const owner =
    typeof automerge.owner === 'string' && automerge.owner ? automerge.owner : undefined;
  const branchPrefix = BranchPrefix.configuredBranchPrefix(config);
  const { mainChecks } = SprigConfig.parseSprig(text);
  return {
    mode: mode as Mode,
    step: step as Step,
    ...(owner === undefined ? {} : { owner }),
    ...(branchPrefix === undefined ? {} : { branchPrefix }),
    ...(mainChecks.length === 0 ? {} : { mainChecks }),
  };
}

/** `automerge` in the default branch's clutch.yaml, after a fetch. */
export async function trunkConfig(run: Run, trunk: string) {
  await Github.must(run, ['git', 'fetch', '--quiet', 'origin', trunk]);
  return parseConfig(await onTrunk(run, trunk, 'clutch.yaml'));
}

/**
 * Whether `owner` approved `sha`: their latest review that approves or asks
 * for changes approves, and names that commit. A review on an older head, or
 * a later request for changes, does not count.
 */
export async function ownerApproved(
  run: Run,
  repo: string,
  pr: string,
  sha: string,
  owner?: string,
) {
  if (!owner) {
    return false;
  }
  const out = await Github.gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/pulls/${pr}/reviews`,
    '--jq',
    `.[] | select(.user.login == "${owner}" and (.state == "APPROVED" or .state == "CHANGES_REQUESTED")) | [.state, .commit_id] | @tsv`,
  );
  const last = out.split('\n').findLast(Boolean)?.split('\t');
  return last?.[0] === 'APPROVED' && last[1] === sha;
}

async function riskTier(run: Run, defaultBranch: string, sha: string) {
  const out = await Github.must(run, [
    'bun',
    'tools/clutch.ts',
    'risk',
    '--base',
    `origin/${defaultBranch}`,
    '--head',
    sha,
    '--json',
  ]);
  return (JSON.parse(out) as { tier: string }).tier;
}

/**
 * One line of the files listing as a `ChangedFile`. The listing gives `null`
 * for a patch or an old path that GitHub left out, and a rule that asks for
 * "no patch" must see none.
 */
function changedFile(line: string): ChangedFile {
  const file = JSON.parse(line) as {
    filename: string;
    patch?: string | null;
    previous_filename?: string | null;
  };
  return {
    filename: file.filename,
    ...(typeof file.patch === 'string' ? { patch: file.patch } : {}),
    ...(file.previous_filename ? { previous: file.previous_filename } : {}),
  };
}

/** The changed files of a pull request, with their diffs. */
export async function changedFiles(run: Run, repo: string, pr: string): Promise<ChangedFile[]> {
  const out = await Github.gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/pulls/${pr}/files?per_page=100`,
    '--jq',
    '.[] | {filename, patch, previous_filename}',
  );
  return out.split('\n').filter(Boolean).map(changedFile);
}

/**
 * The patterns of tools/guardrail-files.json on the default branch, so a PR
 * cannot change the list that judges it. None without the file.
 */
async function guardrails(run: Run, trunk: string): Promise<string[]> {
  const text = await onTrunk(run, trunk, 'tools/guardrail-files.json');
  return text ? (JSON.parse(text) as { patterns: string[] }).patterns : [];
}

/** A conclusion that makes a check red. */
const red = new Set(['failure', 'error']);

/** Each required check that is red on the latest commit of `branch`. A pending check is not red. */
async function redOn(run: Run, repo: string, branch: string, names: string[], login: string) {
  const sha = await Github.gh(run, 'api', `repos/${repo}/commits/${branch}`, '--jq', '.sha');
  const checks = await AutoMergeChecks.checkConclusions(run, repo, sha, names, login);
  return names.filter((name) => checks[name] !== undefined && red.has(checks[name]));
}

/**
 * Judges PR `pr` at the head `head` and acts on the verdict. Returns whether
 * it merged the PR.
 */
export async function judge(
  run: Run,
  target: { pr: string; head: string },
  config: Config,
  log: (line: string) => void = console.log,
): Promise<boolean> {
  const { mode, step } = config;
  const repo = await Github.gh(
    run,
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  );
  const defaultBranch = await Github.gh(
    run,
    'repo',
    'view',
    '--json',
    'defaultBranchRef',
    '--jq',
    '.defaultBranchRef.name',
  );
  const pr = JSON.parse(
    await Github.gh(
      run,
      'pr',
      'view',
      target.pr,
      '--json',
      'state,isDraft,baseRefName,headRefName,headRefOid,author',
    ),
  ) as Pr;
  if (pr.headRefOid !== target.head) {
    log(`The head moved from ${target.head} to ${pr.headRefOid}. Judge the new head.`);
    return false;
  }
  const login = await AutoMergeChecks.ciLogin(run);
  const kind = AutoMergeRules.kindProblem(pr, login, config.branchPrefix);
  if (kind) {
    log(`Not judged: ${kind}`);
    return false;
  }
  const bot = BotRule.botKind(pr.headRefName);
  const names = await MainChecks.requiredChecks(run, repo, defaultBranch);
  const tier = await riskTier(run, defaultBranch, pr.headRefOid);
  // Read once: the bot rule, the contract breaks and the major change judge the same files.
  const changed = await changedFiles(run, repo, target.pr);
  const approved = await ownerApproved(run, repo, target.pr, pr.headRefOid, config.owner);
  let botProblems: string[] = [];
  if (bot === 'renovate') {
    botProblems = BotRule.renovateProblems(changed);
  } else if (bot === 'gardening') {
    botProblems = BotRule.gardeningProblems(
      changed,
      tier,
      await guardrails(run, defaultBranch),
      approved,
    );
  } else if (bot === 'revert') {
    botProblems = await AutoMergeRules.revertProblems(pr.headRefName, tier, (n) =>
      Revert.autoMerged(run, repo, n),
    );
  }
  const checks = await AutoMergeChecks.checkConclusions(run, repo, pr.headRefOid, names, login);
  // Loaded here because `pr status` imports this file, and a project's `pr` runs without TypeScript.
  const { weakerJourneys: weaker } = await import('@tools/github/weaker-journeys');
  const native = await AutoMergeChecks.checkConclusions(
    run,
    repo,
    pr.headRefOid,
    ['native-ios', 'native-android'],
    login,
  );
  const facts: Facts = {
    native,
    pr,
    trusted: login,
    defaultBranch,
    tier,
    checks,
    weakerJourneys: await weaker(run, defaultBranch, pr.headRefOid),
    breaks: await ContractBreaks.contractBreaks(run, repo, changed, pr.headRefOid),
    major: await MajorChange.majorChange(run, repo, target.pr, changed),
    botProblems,
    // A check that runs only after the merge, such as journeys, holds merges while it is red on main too.
    mainRed: await redOn(
      run,
      repo,
      defaultBranch,
      [...new Set([...names, ...(config.mainChecks ?? [])])],
      login,
    ),
    ownerApproved: approved,
    ...(config.branchPrefix === undefined ? {} : { branchPrefix: config.branchPrefix }),
  };
  const reasons = AutoMergeRules.blockers(facts, step);
  const verdict = AutoMergeRules.verdictText(reasons, step, facts.ownerApproved);
  if (mode === 'on' && reasons.length === 0) {
    const judged = { number: target.pr, head: pr.headRefOid, branch: pr.headRefName };
    await AutoMergeEnable.mergeJudged(run, repo, { ...judged, trunk: defaultBranch }, step, log);
    log(`${verdict}\nMerged.`);
    return true;
  }
  if (mode === 'off' || bot) {
    log(verdict);
    return false;
  }
  if (AutoMergeRules.lastStepOn(mode, step)) {
    log(`${verdict}\nNo dry-run comment: the step ${step} is the last.`);
    return false;
  }
  const calibrate = mode === 'on' ? AutoMergeRules.nextStep(step) : step;
  const graded = AutoMergeRules.blockers(facts, calibrate);
  const wait = AutoMergeRules.noVerdictYet(facts);
  if (wait) {
    log(`${verdict}\nNo dry-run comment: ${wait}`);
    return false;
  }
  if (await AutoMergeEnable.hasMarker(run, repo, target.pr, AutoMergeRules.marker(pr.headRefOid))) {
    log(`${verdict}\nThe dry-run comment for this head is already there.`);
    return false;
  }
  await Github.gh(
    run,
    'pr',
    'comment',
    target.pr,
    '--body',
    AutoMergeRules.dryRunComment(facts, graded, calibrate),
  );
  log(`${verdict}\nPosted the dry-run comment for the step ${calibrate}.`);
  return false;
}
