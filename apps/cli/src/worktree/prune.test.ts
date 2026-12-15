import { expect, test } from 'bun:test';
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as Git from '@/git';
import * as GitRepo from '@/testing/git-repo';
import * as GitBackend from '@/worktree/git-backend';
import type { ListedWorktree } from '@/worktree/list';
import * as Prune from '@/worktree/prune';

type Pr = NonNullable<ListedWorktree['pr']>;

/** Makes the checkout at `where` look unused for two days, past prune's wait. */
async function age(where: string) {
  const gitDir = await Git.gitOrThrow(where, 'rev-parse', '--absolute-git-dir');
  const old = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  for (const file of ['HEAD', 'index', 'logs/HEAD']) {
    // A checkout that never staged anything has no index file.
    await utimes(path.join(gitDir, file), old, old).catch(() => null);
  }
}

/**
 * A repository with a checkout per branch in `wt/<name>`. `commit` adds one
 * commit there, and `push` copies the branch to `origin` as a remote ref, so
 * the commits count as held by a remote without a real remote.
 */
async function fixture() {
  const repo = await GitRepo.gitRepo({ 'README.md': '# Shop\n' });
  const backend = GitBackend.gitBackend(repo.root);
  const prs = new Map<string, Pr>();
  const at = (name: string) => path.join(repo.parent, 'wt', name);
  const add = async (name: string) => {
    await Git.gitOrThrow(repo.root, 'worktree', 'add', '--quiet', '-b', name, at(name), 'main');
    return at(name);
  };
  const commit = async (name: string, file = `${name}.txt`) => {
    await writeFile(path.join(at(name), file), `${file}\n`);
    await GitRepo.commitAll(at(name), file);
    return Git.gitOrThrow(at(name), 'rev-parse', 'HEAD');
  };
  const push = (name: string) =>
    Git.gitOrThrow(repo.root, 'update-ref', `refs/remotes/origin/${name}`, name);
  const pr = (name: string, state: string, head: string) =>
    prs.set(name, { number: prs.size + 1, url: 'https://example.test', state, head });
  /** A finished task: one commit, pushed, with a PR in `state` at that commit. */
  const finished = async (name: string, state: string) => {
    await add(name);
    const head = await commit(name);
    await push(name);
    pr(name, state, head);
  };
  const log: string[] = [];
  const stopped: string[] = [];
  const prune = (options: { dryRun?: boolean; cwd?: string } = {}) =>
    Prune.pruneWorktrees(
      { base: 'main', cwd: options.cwd ?? repo.root, dryRun: options.dryRun ?? false },
      {
        backend,
        findPr: (branch) => Promise.resolve(prs.get(branch) ?? null),
        stopServers: (cwd) => {
          stopped.push(cwd);
          return Promise.resolve(false);
        },
        log: (line) => log.push(line),
      },
    );
  const branches = async () => {
    const out = await Git.gitOrThrow(repo.root, 'branch', '--format=%(refname:short)');
    return out.split('\n').toSorted();
  };
  const paths = async () => {
    const records = await backend.list();
    return records.map((record) => record.path);
  };
  return { repo, at, add, commit, push, pr, finished, prune, log, stopped, branches, age, paths };
}

test('prune removes a squash-merged checkout and its branch, and a closed one but not its branch', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.finished('merged', 'MERGED');
  await f.finished('closed', 'CLOSED');
  // A squash merge leaves the branch's commits off main.
  await f.repo.write({ 'squash.txt': 'squash\n' });
  await GitRepo.commitAll(f.repo.root, 'Squash merge');
  const results = await f.prune();
  // git lists the checkouts by name.
  expect(results.map(({ branch, action }) => [branch, action])).toEqual([
    ['closed', 'removed'],
    ['merged', 'removed'],
  ]);
  expect(await f.paths()).toEqual([f.repo.root]);
  expect(await f.branches()).toEqual(['closed', 'main']);
  expect(f.stopped).toEqual([f.at('closed'), f.at('merged')]);
  expect(f.log).toEqual([
    `Removed ${f.at('closed')}: PR #2 is closed, kept closed.`,
    `Removed ${f.at('merged')}: PR #1 is merged.`,
  ]);
});

test('prune removes a checkout at its merged PR head after GitHub deleted the branch', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.add('gone');
  // Never pushed here: the remote branch is gone, and only the PR's head ref holds the commit.
  f.pr('gone', 'MERGED', await f.commit('gone'));
  const results = await f.prune();
  expect(results.map(({ action }) => action)).toEqual(['removed']);
  expect(await f.branches()).toEqual(['main']);
});

test('prune keeps a new checkout without a PR, a new detached one, and one with an open PR', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  // A new branch has no changes of its own, so its changes are all in main. The wait keeps it.
  await f.add('fresh');
  await f.finished('open', 'OPEN');
  const detached = path.join(f.repo.parent, 'wt', 'detached');
  await Git.gitOrThrow(f.repo.root, 'worktree', 'add', '--quiet', '--detach', detached, 'main');
  const results = await f.prune();
  expect(results.map(({ action, reason }) => [action, reason])).toEqual([
    ['kept', 'it was used in the last 24 hours'],
    ['kept', 'it was used in the last 24 hours'],
    ['kept', 'PR #1 is open'],
  ]);
  expect(await f.paths()).toHaveLength(4);
  expect(f.stopped).toEqual([]);
});

test('prune removes an unused checkout without a PR whose changes are all in the base', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  // A lane that an integration PR merged: its branch never had a PR of its own.
  await f.add('lane');
  await f.commit('lane');
  await Git.gitOrThrow(f.repo.root, 'merge', '--quiet', '--no-ff', '--no-edit', 'lane');
  // A review checkout of a commit that main now holds.
  const review = path.join(f.repo.parent, 'wt', 'review');
  await Git.gitOrThrow(f.repo.root, 'worktree', 'add', '--quiet', '--detach', review, 'main');
  await f.repo.write({ 'later.txt': 'later\n' });
  await GitRepo.commitAll(f.repo.root, 'Later work');
  await f.add('idle');
  for (const name of ['lane', 'review', 'idle']) {
    await f.age(f.at(name));
  }
  const results = await f.prune();
  expect(results.map(({ path: where, action, reason }) => [where, action, reason])).toEqual([
    [f.at('idle'), 'removed', 'its changes are all in main'],
    [f.at('lane'), 'removed', 'its changes are all in main'],
    [review, 'removed', 'its changes are all in main'],
  ]);
  expect(await f.paths()).toEqual([f.repo.root]);
  expect(await f.branches()).toEqual(['main']);
});

test('prune keeps an unused checkout without a PR that holds changes the base lacks', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.add('work');
  await f.commit('work');
  await f.push('work');
  const detached = path.join(f.repo.parent, 'wt', 'detached');
  await Git.gitOrThrow(f.repo.root, 'worktree', 'add', '--quiet', '--detach', detached, 'main');
  await writeFile(path.join(detached, 'spike.txt'), 'spike\n');
  await GitRepo.commitAll(detached, 'Spike');
  await f.age(f.at('work'));
  await f.age(detached);
  const results = await f.prune();
  expect(results.map(({ action, reason }) => [action, reason])).toEqual([
    ['kept', 'its HEAD is detached, and main lacks its changes'],
    ['kept', 'its branch has no PR, and main lacks its changes'],
  ]);
  expect(await f.paths()).toHaveLength(3);
});

test('prune removes an unused checkout of a closed PR when main holds its changes another way', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  // The PR closed, its branch went on locally, and the same changes reached main in other commits.
  await f.finished('rebased', 'CLOSED');
  await f.commit('rebased', 'more.txt');
  await f.repo.write({ 'rebased.txt': 'rebased.txt\n', 'more.txt': 'more.txt\n' });
  await GitRepo.commitAll(f.repo.root, 'Integration merge');
  const recent = await f.prune({ dryRun: true });
  expect(recent.map(({ reason }) => reason)).toEqual(['it has 1 commit(s) that no remote holds']);
  await f.age(f.at('rebased'));
  const results = await f.prune();
  expect(results.map(({ action, reason }) => [action, reason])).toEqual([
    ['removed', 'its changes are all in main'],
  ]);
  expect(await f.branches()).toEqual(['main']);
});

test('prune keeps a finished checkout that would lose work, or that the command runs in', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.finished('dirty', 'MERGED');
  await writeFile(path.join(f.at('dirty'), 'scratch.txt'), 'scratch\n');
  await f.finished('unpushed', 'MERGED');
  await f.commit('unpushed', 'more.txt');
  await f.finished('after', 'MERGED');
  await f.commit('after', 'next.txt');
  await f.push('after');
  await f.finished('here', 'MERGED');
  const inside = path.join(f.at('here'), 'apps');
  await mkdir(inside);
  const results = await f.prune({ cwd: inside });
  expect(results.map(({ branch, reason }) => [branch, reason])).toEqual([
    ['after', 'it has commits after PR #3'],
    ['dirty', 'it has uncommitted changes'],
    ['here', 'this command runs inside it'],
    ['unpushed', 'it has 1 commit(s) that no remote holds'],
  ]);
  expect(await f.paths()).toHaveLength(5);
  expect(await f.branches()).toEqual(['after', 'dirty', 'here', 'main', 'unpushed']);
});

test('prune --dry-run names what it would remove and removes nothing', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.finished('merged', 'MERGED');
  const results = await f.prune({ dryRun: true });
  expect(results).toEqual([
    { path: f.at('merged'), branch: 'merged', action: 'removed', reason: 'PR #1 is merged' },
  ]);
  expect(f.log).toEqual([`Would remove ${f.at('merged')}: PR #1 is merged.`]);
  expect(await f.paths()).toHaveLength(2);
  expect(f.stopped).toEqual([]);
});

test('prune reports a removal that fails and goes on to the next checkout', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.finished('locked', 'MERGED');
  await f.finished('merged', 'MERGED');
  await Git.gitOrThrow(f.repo.root, 'worktree', 'lock', f.at('locked'));
  const results = await f.prune();
  expect(results.map(({ branch, action }) => [branch, action])).toEqual([
    ['locked', 'failed'],
    ['merged', 'removed'],
  ]);
  expect(f.log[0]).toStartWith(`Failed to remove ${f.at('locked')}: git worktree remove`);
  expect(await f.branches()).toEqual(['locked', 'main']);
});

test('prune finds a worktree that T3 Code made under ~/.t3/worktrees', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  const t3 = path.join(f.repo.parent, 'home', '.t3', 'worktrees', 'shop', 'sh-1000');
  const branch = 'clutch/sh-1000-fix';
  await Git.gitOrThrow(f.repo.root, 'worktree', 'add', '--quiet', '-b', branch, t3, 'main');
  await writeFile(path.join(t3, 'fix.txt'), 'fix\n');
  await GitRepo.commitAll(t3, 'Fix');
  await Git.gitOrThrow(f.repo.root, 'merge', '--quiet', '--no-ff', '--no-edit', branch);
  f.pr(branch, 'MERGED', await Git.gitOrThrow(t3, 'rev-parse', 'HEAD'));
  const results = await f.prune();
  expect(results.map(({ path: where, action }) => [where, action])).toEqual([[t3, 'removed']]);
  expect(await f.branches()).toEqual(['main']);
});

test('prune keeps a checkout when failed stop still records processes', async () => {
  const f = await fixture();
  await using _repo = f.repo;
  await f.repo.write({ '.gitignore': '.data/\n' });
  await GitRepo.commitAll(f.repo.root, 'Ignore runtime state');
  await f.finished('live', 'MERGED');
  const where = f.at('live');
  await mkdir(path.join(where, '.data'), { recursive: true });
  await writeFile(
    path.join(where, '.data/dev-run.json'),
    JSON.stringify({
      pid: 0,
      children: [123],
    }),
  );
  const results = await Prune.pruneWorktrees(
    { base: 'main', cwd: f.repo.root, dryRun: false },
    {
      backend: GitBackend.gitBackend(f.repo.root),
      findPr: async () => ({
        number: 1,
        state: 'MERGED',
        head: await Git.gitOrThrow(where, 'rev-parse', 'HEAD'),
        url: 'https://example.test',
      }),
      stopServers: () => Promise.reject(new Error('Process stop failed')),
      log: (line) => f.log.push(line),
    },
  );
  expect(results[0]?.action).toBe('failed');
  expect(results[0]?.reason).toBe('Process stop failed');
  expect(await f.paths()).toContain(where);
});
