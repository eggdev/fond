import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as BranchPrefix from '@tools/github/branch-prefix';
import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';
import { Option } from 'effect';

const tracker = '.clutch/TRACKER.md';

/** The prefix of an agent's branch, from clutch.yaml at `root`. See `branchPrefixOf`. */
export async function branchPrefix(root: string) {
  const file = Bun.file(path.join(root, 'clutch.yaml'));
  return BranchPrefix.branchPrefixOf(
    (await file.exists()) ? Bun.YAML.parse(await file.text()) : null,
  );
}

type Pr = { number: number; url: string; title: string; body: string; head: string; base: string };

async function view(run: Run, number: string): Promise<Pr> {
  const out = await Github.must(run, [
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'number,url,title,body,headRefName,baseRefName',
  ]);
  const pr = JSON.parse(out) as Omit<Pr, 'head' | 'base'> & {
    headRefName: string;
    baseRefName: string;
  };
  return { ...pr, head: pr.headRefName, base: pr.baseRefName };
}

/** An issue id of `.clutch/issues`, such as CL-117 or CL-1002, or a ticket id such as SHOP-1000. */
const idPattern = /^[A-Z][A-Z0-9]*-\d{3,}[a-z]?$/iu;

/** The number of an id, after its letters: 1002 for CL-1002. */
const numberOf = (id: string) => id.slice(id.indexOf('-') + 1).toLowerCase();

/**
 * Whether the number names an issue of `.clutch/issues` at `root`. A number of
 * 3 digits always does. An issue number may have 4 digits too, so 1002 may be
 * the issue CL-1002 or a ticket: the issue files decide.
 */
async function isIssue(root: string, number: string) {
  if (/^\d{3}[a-z]?$/u.test(number)) {
    return true;
  }
  const names = await readdir(path.join(root, '.clutch/issues')).catch(() => []);
  return names.some((name) => name.toLowerCase().endsWith(`-${number}.md`));
}

/**
 * The PR that `target` names: a number, a branch, an issue id such as CL-117,
 * SHOP-101 or CL-1002, or a ticket id such as CL-1000. An id's branch is the
 * prefix and the id's number, as `idBranch` makes it.
 */
async function resolve(run: Run, root: string, target: string) {
  if (/^\d+$/u.test(target)) {
    return view(run, target);
  }
  let branch = target;
  if (idPattern.test(target)) {
    const prefix = `${await branchPrefix(root)}${numberOf(target)}-`;
    const out = await Github.must(run, [
      'gh',
      'pr',
      'list',
      '--state',
      'open',
      '--json',
      'headRefName',
    ]);
    const heads = (JSON.parse(out || '[]') as { headRefName: string }[])
      .map((pr) => pr.headRefName)
      .filter((head) => head.startsWith(prefix));
    if (heads.length !== 1) {
      throw new Error(`${heads.length} open PRs have a branch that starts with ${prefix}.`);
    }
    branch = Option.getOrThrow(Option.fromUndefinedOr(heads[0]));
  }
  const found = await Github.prWithHead(run, branch);
  if (!found) {
    throw new Error(`No open PR has the head ${branch}.`);
  }
  return view(run, String(found.number));
}

const forkKey = (branch: string) => `branch.${branch}.clutchForkPoint`;

/**
 * Remembers where a stacked branch left its base, in the clone's git config.
 * When the base is later rewritten, or merges into the default branch with
 * other commits, `pr sync` replays only the branch's own commits.
 */
export async function recordForkPoint(run: Run, branch: string, base: string) {
  const point = await Github.must(run, ['git', 'merge-base', 'HEAD', `origin/${base}`]);
  await Github.must(run, ['git', 'config', forkKey(branch), point]);
}

/** The files with a merge conflict. */
async function conflicts(run: Run) {
  const out = await Github.must(run, ['git', 'diff', '--name-only', '--diff-filter=U']);
  return out.split('\n').filter(Boolean);
}

/**
 * Rebases the PR's branch on its base. A PR never commits the tracker, which
 * the release generates on the default branch, so a conflict in it comes from
 * an older branch: the base's copy wins. Any other conflict stops, with the
 * rebase left in progress for the author to finish.
 */
/** Whether `commit` is an ancestor of `of`. */
async function contains(run: Run, commit: string, of: string) {
  const result = await run(['git', 'merge-base', '--is-ancestor', commit, of]);
  return result.ok;
}

/**
 * The commits that a rewrite of the base PR left behind: the head before each
 * force push, newest first. They are where a branch stacked on it may fork.
 */
async function forcePushedHeads(run: Run, base: string) {
  const below = await Github.prWithHead(run, base);
  if (!below) {
    return [];
  }
  const result = await run([
    'gh',
    'api',
    'graphql',
    '-F',
    'owner={owner}',
    '-F',
    'name={repo}',
    '-F',
    `number=${below.number}`,
    '-f',
    'query=query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { timelineItems(last: 50, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) { nodes { ... on HeadRefForcePushedEvent { beforeCommit { oid } } } } } } }',
    '--jq',
    '.data.repository.pullRequest.timelineItems.nodes[].beforeCommit.oid',
  ]);
  return result.ok ? result.out.split('\n').filter(Boolean).toReversed() : [];
}

/**
 * Where the branch left its base. In order: the point that pr open or pr sync
 * recorded in this clone, Git's fork point from the reflog of the base, then
 * the newest head that the base PR had before a force push. A point counts
 * only when the branch still contains it, since a branch rebased by hand sits
 * on the base it was rebased onto.
 */
async function forkPoint(run: Run, branch: string, base: string) {
  const recorded = await run(['git', 'config', '--get', forkKey(branch)]);
  const reflog = await run(['git', 'merge-base', '--fork-point', `origin/${base}`, 'HEAD']);
  const candidates = [recorded, reflog].flatMap((result) =>
    result.ok && result.out.trim() ? [result.out.trim()] : [],
  );
  for (const point of [...candidates, ...(await forcePushedHeads(run, base))]) {
    if (await contains(run, point, 'HEAD')) {
      return point;
    }
  }
  return '';
}

async function rebase(run: Run, branch: string, base: string) {
  const point = await forkPoint(run, branch, base);
  // A fork point that the new base does not contain means the base moved under
  // the branch, so the commits below the point are not the branch's own.
  const moved = point !== '' && !(await contains(run, point, `origin/${base}`));
  let step = await run(
    moved
      ? ['git', 'rebase', '--onto', `origin/${base}`, point]
      : ['git', 'rebase', `origin/${base}`],
  );
  for (let round = 0; !step.ok && round < 100; round += 1) {
    const files = await conflicts(run);
    const other = files.filter((file) => file !== tracker);
    if (files.length === 0 || other.length > 0) {
      throw new Error(
        `The rebase stopped on ${other.join(', ') || 'an error'}. Resolve it, run git rebase --continue, then run pr sync again.\n${step.err || step.out}`,
      );
    }
    // In a rebase, "ours" is the base that the commits are replayed onto.
    await Github.must(run, ['git', 'checkout', '--ours', '--', tracker]);
    await Github.must(run, ['git', 'add', tracker]);
    step = await run(['git', '-c', 'core.editor=true', 'rebase', '--continue']);
  }
}

/**
 * `pr sync`: brings a PR's branch up to date with its base, checks it, and
 * pushes it with a lease, keeping the title and the body.
 */
export async function sync(
  run: Run,
  root: string,
  target: string,
  open: (options: {
    title: string;
    'body-file': string;
    base: string;
    force: true;
  }) => Promise<number>,
) {
  const pr = await resolve(run, root, target);
  if ((await Github.must(run, ['git', 'status', '--porcelain'])) !== '') {
    throw new Error('Commit or stash your changes before pr sync.');
  }
  if ((await Github.must(run, ['git', 'branch', '--show-current'])) !== pr.head) {
    await Github.must(run, ['git', 'switch', pr.head]);
  }
  await Github.must(run, ['git', 'fetch', '--prune', 'origin']);
  await rebase(run, pr.head, pr.base);
  // The branch now sits on the base's tip, the fork point for the next sync.
  await recordForkPoint(run, pr.head, pr.base);
  await Github.must(run, ['bun', 'run', 'validate'], { inherit: true });
  const folder = await mkdtemp(path.join(tmpdir(), 'pr-sync-'));
  const body = path.join(folder, 'body.md');
  await writeFile(body, pr.body);
  return open({ title: pr.title, 'body-file': body, base: pr.base, force: true });
}

/** An issue's record in the tracker, from `clutch issues --json`. */
type Tracked = { id: string; status: string; pr: string; file: string };

async function trackedIssues(run: Run): Promise<Tracked[]> {
  const out = await Github.must(run, Github.clutch('issues', '--json'));
  return (JSON.parse(out) as { issues: Tracked[] }).issues;
}

/**
 * The number of the issue that a branch works on, by the branch prefix:
 * `clutch/cl-123-x` gives 123 and `shop/shop-1002-x` gives 1002. Undefined
 * when the name carries no number of 3 digits or more.
 */
function issueNumberOf(branch: string, prefix: string) {
  const escaped = prefix.replaceAll(/[$()*+.?[\\\]^{|}]/gu, '\\$&');
  return new RegExp(`^${escaped}(\\d{3,}[a-z]?)(?:-|$)`, 'iu').exec(branch)?.[1]?.toLowerCase();
}

/**
 * Marks the issue done, in a commit of only its issue file. `url` is the PR's
 * link when the PR is known. It commits nothing when the issue already says so.
 * Returns whether it committed.
 */
async function commitDone(run: Run, issue: Tracked, url?: string) {
  if (issue.status === 'done' && (url === undefined || issue.pr === url)) {
    return false;
  }
  const link = url === undefined ? [] : ['--pr', url];
  await Github.must(run, Github.clutch('issues', 'set', issue.id, 'done', ...link));
  await Github.must(run, ['git', 'add', issue.file]);
  await Github.must(run, [
    'git',
    'commit',
    '--quiet',
    '--message',
    `chore(tracker): mark ${issue.id} done`,
    '--',
    issue.file,
  ]);
  return true;
}

/**
 * `pr open` marks the branch's issue done in the PR head before it pushes. A
 * merge can come as soon as the checks pass, so the merged default branch then
 * says `done` too. The prefix stands for the issue's letters, so
 * `shop/shop-201-x` works on CL-201. A number of 4 digits with no file in
 * `.clutch/issues`, such as the 1000 of a ticket branch, is left alone: it
 * commits no issue file.
 */
export async function markBranchDone(run: Run, root: string, branch: string, url?: string) {
  const number = issueNumberOf(branch, await branchPrefix(root));
  if (!number || !(await isIssue(root, number))) {
    return;
  }
  const tracked = await trackedIssues(run);
  const issue = tracked.find((candidate) => numberOf(candidate.id) === number);
  if (!issue) {
    console.log(`Note: no issue numbered ${number} is in .clutch/issues, so none is marked done.`);
    return;
  }
  await commitDone(run, issue, url);
}

/**
 * `pr ready`: adds the PR's link to the issue, or re-marks it, in one commit of
 * the issue file, then pushes. It does nothing when the issue already says
 * `done` with this link. The release regenerates the tracker on the default
 * branch.
 */
export async function ready(run: Run, root: string, id: string, number: string) {
  const pr = await view(run, number);
  const expected = `${await branchPrefix(root)}${numberOf(id)}`;
  if (!pr.head.startsWith(expected)) {
    console.log(`Note: the branch ${pr.head} does not start with ${expected}.`);
  }
  if ((await Github.must(run, ['git', 'branch', '--show-current'])) !== pr.head) {
    throw new Error(`Switch to ${pr.head}, the branch of #${pr.number}, first.`);
  }
  const tracked = await trackedIssues(run);
  const issue = tracked.find((candidate) => candidate.id === id);
  if (!issue) {
    throw new Error(`No issue ${id} in .clutch/issues.`);
  }
  if (!(await commitDone(run, issue, pr.url))) {
    console.log(`${id} is already done in ${pr.url}. Nothing to commit.`);
    return 0;
  }
  const pushed = await run(['git', 'push', 'origin', 'HEAD'], { inherit: true });
  if (!pushed.ok) {
    throw new Error('The push failed. Read the git output above.');
  }
  console.log(`${id} is done in ${pr.url}. Merge it once the checks pass again.`);
  return 0;
}
