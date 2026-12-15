import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';
import * as Changeset from '@tools/release/changeset';

/**
 * Reverts a merged pull request on a `revert/<number>` branch and opens the
 * revert PR, with the session's own `gh` login. It works in a temporary
 * worktree of the base branch, so the session's checkout stays as it was.
 * `bun run pr revert` and the automatic reverts run it. See
 * https://github.com/eggdev/clutch/blob/main/docs/contributing/operations/rollback.md#revert-a-merged-pull-request.
 *
 * When auto-merge merged the reverted PR, it also files a `risk-tighten` issue
 * that lists the PR's files and their risk tiers, and proposes to tighten the
 * path that broke.
 *
 * A PR that carries the `drill` label was a rehearsal. The revert PR carries
 * `drill` too, so it does not count toward the revert metric, and no
 * risk-tighten issue is filed.
 */

const root = path.resolve(import.meta.dir, '../..');

/** The start of the comment that auto-merge posts when it merges. */
const enabledMarker = '<!-- automerge-enabled:';

/**
 * Whether auto-merge merged `pr`: the merge judge posted the enabled marker on
 * it. Only a bot's comment or the local CI login's comment counts. The judge
 * runs in the owner's session, so this proof is only as strong as that login.
 */
export async function autoMerged(run: Run, repo: string, pr: string) {
  const login = await AutoMergeChecks.ciLogin(run);
  const out = await Github.must(run, [
    'gh',
    'api',
    '--paginate',
    `repos/${repo}/issues/${pr}/comments`,
    '--jq',
    `.[] | select((.user.type == "Bot" or .user.login == "${login}") and (.body | contains("${enabledMarker}"))) | .id`,
  ]);
  return out.length > 0;
}

/** The commit-msg hook's limit on the first line. */
const maxLength = 72;

/** The conventional title of the revert: `revert: <original title>`, cut to fit one line. */
export function revertTitle(title: string) {
  const full = `revert: ${title}`;
  return full.length <= maxLength ? full : `${full.slice(0, maxLength - 3).trimEnd()}...`;
}

type Write = (file: string, text: string) => Promise<void>;

const writeFile: Write = async (file, text) => {
  await Bun.write(file, text);
};

/** The label of the issues that propose to tighten a risk path after a revert. */
const tightenLabel = 'risk-tighten';

type RiskFile = { path: string; tier: string; pattern?: string };

/** The body of the issue that proposes to tighten the path of a reverted change. */
function tightenBody(lead: string, files: RiskFile[]) {
  return [
    `${lead} Its files and their risk tiers:`,
    '',
    ...files.map((file) => `- \`${file.path}\`: ${file.tier} (${file.pattern ?? 'unmatched'})`),
    '',
    'If one of these paths caused the break, tighten it: add it to a one-way-door rule in `.clutch/risk.yaml`, or add a check that catches the break. If the path did not cause it, such as a flaky test, close this issue with the reason.',
    '',
    'See https://github.com/eggdev/clutch/blob/main/docs/contributing/operations/rollback.md#tighten-after-a-revert.',
  ].join('\n');
}

/** A change that was reverted, for its `risk-tighten` issue. */
export type Reverted = {
  /** The commit that landed the change. The issue lists the files that it changed. */
  sha: string;
  /** The issue's title. */
  title: string;
  /** The issue's first sentence: what landed the change, and where it was reverted. */
  lead: string;
};

/**
 * Files the `risk-tighten` issue of a reverted change: its files and their
 * risk tiers, with the proposal to tighten the path that broke. Returns the
 * issue's link. `pr revert` and the Sprig promoter file it.
 */
export async function fileTightenIssue(run: Run, { sha, title, lead }: Reverted) {
  const risk = JSON.parse(
    await Github.must(run, [
      'bun',
      'tools/clutch.ts',
      'risk',
      '--base',
      `${sha}^1`,
      '--head',
      sha,
      '--json',
    ]),
  ) as { files?: RiskFile[] };
  await Github.must(run, ['gh', 'label', 'create', tightenLabel, '--force', '--color', 'd93f0b']);
  return Github.must(run, [
    'gh',
    'issue',
    'create',
    '--title',
    title,
    '--label',
    tightenLabel,
    '--body',
    tightenBody(lead, risk.files ?? []),
  ]);
}

/** The merged PR to revert. */
export type Target = { pr: string; sha: string; title: string; base: string; drill: boolean };

/** The merge commit, title, base and `drill` label of merged PR `pr`. */
export async function targetOf(run: Run, repo: string, pr: string): Promise<Target> {
  const view = JSON.parse(
    await Github.must(run, [
      'gh',
      'pr',
      'view',
      pr,
      '--repo',
      repo,
      '--json',
      'state,mergeCommit,title,baseRefName,labels',
    ]),
  ) as {
    state: string;
    mergeCommit: { oid: string } | null;
    title: string;
    baseRefName: string;
    labels: { name: string }[];
  };
  if (view.state !== 'MERGED' || !view.mergeCommit) {
    throw new Error(
      `#${pr} is ${view.state.toLowerCase()}, not merged, so there is nothing to revert.`,
    );
  }
  return {
    pr,
    sha: view.mergeCommit.oid,
    title: view.title,
    base: view.baseRefName,
    drill: view.labels.some((label) => label.name === 'drill'),
  };
}

async function revertIn(
  run: Run,
  context: {
    repo: string;
    target: Target;
    dir: string;
    write: Write;
    log: (text: string) => void;
  },
): Promise<{ code: number; url?: string }> {
  const { repo, target, dir, write, log } = context;
  const { pr, sha, title, base, drill } = target;
  const branch = `revert/${pr}`;
  const git = (...args: string[]) => ['git', '-C', dir, ...args];
  // A merge commit names its first parent, the base, as the side to keep.
  const commit = await Github.must(run, git('rev-list', '--parents', '-n', '1', sha));
  const mainline = commit.split(' ').length > 2 ? ['-m', '1'] : [];
  const reverted = await run(git('revert', '--no-commit', ...mainline, sha));
  if (!reverted.ok) {
    await run(git('revert', '--abort'));
    await Github.must(run, [
      'gh',
      'pr',
      'comment',
      pr,
      '--repo',
      repo,
      '--body',
      `The revert of ${sha.slice(0, 7)} does not apply cleanly: a later change touches the same lines. Revert it by hand, or fix forward.`,
    ]);
    log(`The revert of #${pr} conflicts. Commented on the PR.`);
    return { code: 1 };
  }
  const subject = revertTitle(title);
  const changeset = path.join(Changeset.changesetDir, `revert-${pr}.md`);
  await write(
    path.join(dir, changeset),
    Changeset.changesetText(await Changeset.packageName(root), 'patch', subject),
  );
  // The commit and push hooks run in the worktree, so it needs its own install.
  await Github.must(run, ['bun', 'install', '--frozen-lockfile', '--silent', '--cwd', dir]);
  await Github.must(run, git('add', '--all'));
  await Github.must(
    run,
    git('commit', '--message', `${subject}\n\nThis reverts #${pr}, merge commit ${sha}.`),
  );
  await Github.must(run, git('push', 'origin', `HEAD:refs/heads/${branch}`), { inherit: true });
  const drillNote = drill
    ? ' This is a rehearsal: the original PR carries `drill`, so this revert does not count toward the revert metric, and no risk-tighten issue is filed.'
    : '';
  const url = await Github.must(run, [
    'gh',
    'pr',
    'create',
    '--repo',
    repo,
    '--base',
    base,
    '--head',
    branch,
    '--title',
    subject,
    ...(drill ? ['--label', 'drill'] : []),
    '--body',
    `Reverts #${pr} (merge commit ${sha}).${drillNote}\n\nWhen auto-merge merged the original PR and this revert is low or medium risk, auto-merge takes it once its checks pass. Otherwise, a person merges it.`,
  ]);
  await Github.must(run, [
    'gh',
    'pr',
    'comment',
    pr,
    '--repo',
    repo,
    '--body',
    `Reverted in ${url}. Reply here with the reason for the revert, so the next change avoids it.`,
  ]);
  log(`Opened ${url}.`);
  if (!drill && (await autoMerged(run, repo, pr))) {
    const issue = await fileTightenIssue(run, {
      sha,
      title: `Tighten risk? #${pr} was reverted after auto-merge`,
      lead: `Auto-merge merged #${pr}, and it was reverted in ${url}.`,
    });
    log(`Auto-merge merged #${pr}. Filed ${issue} to tighten its path.`);
  }
  return { code: 0, url };
}

type Options = {
  write?: Write;
  log?: (text: string) => void;
  /** The temporary worktree. Tests pass one. */
  dir?: string;
};

/** Removes what `runRevert` made, and says what it could not remove, with the command that does. */
async function cleanUp(
  run: Run,
  made: { dir: string; worktree: boolean; branch: boolean; path: string; name: string },
) {
  const left: string[] = [];
  if (made.worktree) {
    const removed = await run(['git', 'worktree', 'remove', '--force', made.path]);
    if (!removed.ok) {
      left.push(`the worktree ${made.path} remains. Run: git worktree remove --force ${made.path}`);
    }
  }
  if (made.branch) {
    const deleted = await run(['git', 'branch', '--delete', '--force', made.name]);
    if (!deleted.ok) {
      left.push(`the branch ${made.name} remains. Run: git branch -D ${made.name}`);
    }
  }
  if (made.dir) {
    try {
      await rm(made.dir, { recursive: true, force: true });
    } catch (error) {
      left.push(`the folder ${made.dir} remains (${String(error)}). Delete it by hand.`);
    }
  }
  return left;
}

/**
 * Reverts `target` and opens its revert PR. Returns the exit code and the
 * revert PR's link. A revert branch that already exists is left alone.
 */
export async function runRevert(
  run: Run,
  repo: string,
  target: Target,
  options: Options = {},
): Promise<{ code: number; url?: string }> {
  const { write = writeFile, log = console.log } = options;
  const { pr, base } = target;
  const branch = `revert/${pr}`;
  const existing = await run(['git', 'ls-remote', '--exit-code', '--heads', 'origin', branch]);
  if (existing.ok) {
    log(`${branch} already exists. Its revert PR is open or done.`);
    return { code: 0 };
  }
  await Github.must(run, ['git', 'fetch', '--quiet', 'origin', base]);
  const local = await run(['git', 'show-ref', '--verify', '--quiet', `refs/heads/${branch}`]);
  if (local.ok) {
    throw new Error(
      `The local branch ${branch} is left from an earlier revert. Delete it with \`git branch -D ${branch}\`, then run the revert again.`,
    );
  }
  // What this run made, so the cleanup removes exactly that, even after a failed step.
  const made = { dir: '', worktree: false, branch: false };
  let outcome: { code: number; url?: string } = { code: 1 };
  let failure: unknown;
  try {
    if (options.dir === undefined) {
      made.dir = await mkdtemp(path.join(tmpdir(), 'clutch-revert-'));
    }
    const dir = options.dir ?? made.dir;
    const added = await run([
      'git',
      'worktree',
      'add',
      '--quiet',
      '-b',
      branch,
      dir,
      `origin/${base}`,
    ]);
    made.worktree = added.ok;
    // A failed add can still have made the branch.
    const madeBranch = await run([
      'git',
      'show-ref',
      '--verify',
      '--quiet',
      `refs/heads/${branch}`,
    ]);
    made.branch = added.ok || madeBranch.ok;
    if (!added.ok) {
      throw new Error(`git worktree add ${dir} failed: ${added.err || added.out}`);
    }
    outcome = await revertIn(run, { repo, target, dir, write, log });
  } catch (error) {
    failure = error;
  }
  const left = await cleanUp(run, { ...made, path: options.dir ?? made.dir, name: branch });
  for (const line of left) {
    log(`Cleanup failed: ${line}`);
  }
  if (failure !== undefined) {
    throw failure;
  }
  if (left.length > 0) {
    throw new Error(
      `The revert ran, but its cleanup left ${left.length} item(s). Read the lines above.`,
    );
  }
  return outcome;
}
