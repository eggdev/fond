import { expect, test } from 'bun:test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as Git from '@/git';
import { defined } from '@/testing/defined';
import * as GitRepo from '@/testing/git-repo';
import { worktreeCommand } from '@/worktree-command';
import type { WorktreeBackend, WorktreeRecord } from '@/worktree/backend';
import * as GitBackend from '@/worktree/git-backend';
import * as WorktreeList from '@/worktree/list';
import * as Names from '@/worktree/names';
import { newWorktree } from '@/worktree/new';
import type { NewWorktreeSteps } from '@/worktree/new';
import { removeWorktree } from '@/worktree/remove';
import * as Settings from '@/worktree/settings';

const config = [
  'schemaVersion: 1',
  'project: shop',
  'template: { repo: eggdev/clutch }',
  'capabilities: {}',
  'worktree:',
  '  root: ../shop.worktrees',
  '  copy: [.env.local, missing.env]',
  "  setup: ['touch setup-ran']",
  '',
].join('\n');

/** The steps of `new`, with git and the shell real, and the rest recorded. */
function steps(backend: WorktreeBackend) {
  const log: string[] = [];
  const started: [string, string][] = [];
  const value: NewWorktreeSteps = {
    backend,
    fetch: () => Promise.resolve({ ok: true, err: '' }),
    shell: (command, cwd) => Bun.spawn(['sh', '-c', command], { cwd }).exited,
    startIssue: (issue, cwd) => {
      started.push([issue, cwd]);
      return Promise.resolve(0);
    },
    devCheck: () => Promise.resolve(null),
    log: (line) => log.push(line),
  };
  return { value, log, started };
}

test('new makes a branch from the base in its own folder, copies the files and runs the setup', async () => {
  await using repo = await GitRepo.gitRepo({ 'clutch.yaml': config, 'README.md': '# Shop\n' });
  await writeFile(path.join(repo.root, '.env.local'), 'SECRET=1\n');
  const settings = await Settings.worktreeSettings(repo.root);
  expect(settings.root).toBe(path.join(repo.parent, 'shop.worktrees'));
  const { value, log, started } = steps(GitBackend.gitBackend(repo.root));
  const made = await newWorktree(
    { repoRoot: repo.root, slug: 'cart-total', base: 'main', settings },
    value,
  );
  const target = path.join(repo.parent, 'shop.worktrees/cart-total');
  expect(made).toMatchObject({ path: target, branch: 'shop/cart-total', copied: ['.env.local'] });
  expect(await Git.gitOrThrow(target, 'branch', '--show-current')).toBe('shop/cart-total');
  expect(await readFile(path.join(target, '.env.local'), 'utf-8')).toBe('SECRET=1\n');
  expect(await Bun.file(path.join(target, 'setup-ran')).exists()).toBe(true);
  expect(log).toContain(`Path: ${target}`);
  expect(log).toContain('Branch: shop/cart-total (from main)');
  expect(started).toEqual([]);
  await expect(
    newWorktree({ repoRoot: repo.root, slug: 'cart-total', base: 'main', settings }, value),
  ).rejects.toThrow('already holds a checkout');
});

test('--issue names the branch after the issue and starts the issue in the new checkout', async () => {
  await using repo = await GitRepo.gitRepo({ 'clutch.yaml': config });
  const { value, started } = steps(GitBackend.gitBackend(repo.root));
  const made = await newWorktree(
    {
      repoRoot: repo.root,
      slug: 'worktree',
      issue: 'CL-201',
      base: 'main',
      settings: await Settings.worktreeSettings(repo.root),
    },
    value,
  );
  expect(made.branch).toBe('shop/cl-201-worktree');
  expect(started).toEqual([['CL-201', made.path]]);
});

test('a failed setup command stops with the checkout path', async () => {
  await using repo = await GitRepo.gitRepo({
    'clutch.yaml': config.replace('touch setup-ran', 'exit 3'),
  });
  const { value } = steps(GitBackend.gitBackend(repo.root));
  await expect(
    newWorktree(
      {
        repoRoot: repo.root,
        slug: 'broken',
        base: 'main',
        settings: await Settings.worktreeSettings(repo.root),
      },
      value,
    ),
  ).rejects.toThrow('Setup command "exit 3" exited 3');
});

test('without a worktree block, checkouts go beside the repository and the setup installs dependencies', async () => {
  await using repo = await GitRepo.gitRepo({ 'package.json': '{}' }, { name: 'shop' });
  expect(await Settings.worktreeSettings(repo.root)).toEqual({
    root: path.join(repo.parent, 'shop.worktrees'),
    copy: [],
    setup: Settings.defaultSetup,
    check: Settings.defaultCheck,
    branchNamespace: 'clutch',
    branchPrefix: 'clutch/cl-',
  });
});

test('list shows each checkout with its branch, dirty state, issue and PR', async () => {
  await using repo = await GitRepo.gitRepo({ 'clutch.yaml': config });
  const settings = await Settings.worktreeSettings(repo.root);
  const { value } = steps(GitBackend.gitBackend(repo.root));
  const a = await newWorktree(
    { repoRoot: repo.root, slug: 'a', issue: 'CL-201', base: 'main', settings },
    value,
  );
  await newWorktree({ repoRoot: repo.root, slug: 'b', base: 'main', settings }, value);
  // The setup file is untracked, so both are dirty. Commit it in one of them.
  await GitRepo.commitAll(a.path, 'Setup');
  const listed = await WorktreeList.listWorktrees(GitBackend.gitBackend(repo.root), (branch) =>
    Promise.resolve(
      branch === 'shop/cl-201-a'
        ? { number: 7, url: 'https://example.test/7', state: 'OPEN', head: 'c'.repeat(40) }
        : null,
    ),
  );
  expect(
    listed.map(({ branch, dirty, main, issue, pr }) => ({
      branch,
      dirty,
      main,
      issue,
      pr: pr?.number ?? null,
    })),
  ).toEqual([
    { branch: 'main', dirty: false, main: true, issue: null, pr: null },
    { branch: 'shop/cl-201-a', dirty: false, main: false, issue: 'CL-201', pr: 7 },
    { branch: 'shop/b', dirty: true, main: false, issue: null, pr: null },
  ]);
  expect(WorktreeList.formatWorktrees(listed).split('\n')[1]).toContain(
    'shop/cl-201-a  clean  CL-201  PR #7 open',
  );
});

test('the commands work on any backend, so they do not call git themselves', async () => {
  const records: WorktreeRecord[] = [
    { path: '/repo', branch: 'main', head: 'a'.repeat(40), dirty: false },
  ];
  const calls: string[] = [];
  const fake: WorktreeBackend = {
    create: async ({ branch, path: where }) => {
      calls.push(`create ${branch} ${where}`);
      // The setup comes from the new checkout's clutch.yaml, so the fake checkout holds one.
      await mkdir(where, { recursive: true });
      await writeFile(path.join(where, 'clutch.yaml'), config.replace('touch setup-ran', 'true'));
      const record = { path: where, branch, head: 'b'.repeat(40), dirty: false };
      records.push(record);
      return record;
    },
    list: () => Promise.resolve(records),
    remove: () => Promise.resolve(),
    state: () =>
      Promise.resolve({ unpushed: 0, merged: false, landed: false, lastUsed: new Date() }),
    deleteBranch: () => Promise.resolve(),
  };
  await using folder = await GitRepo.gitRepo({}, { git: false });
  const { value } = steps(fake);
  await newWorktree(
    {
      repoRoot: folder.root,
      slug: 'fake',
      issue: 'CL-300',
      base: 'origin/main',
      settings: { root: path.join(folder.parent, 'wt'), copy: [] },
    },
    value,
  );
  expect(calls).toEqual([`create clutch/cl-300-fake ${path.join(folder.parent, 'wt/fake')}`]);
  const listed = await WorktreeList.listWorktrees(fake, () => Promise.resolve(null));
  expect(listed.map((item) => item.issue)).toEqual([null, 'CL-300']);
});

test('names, issue links and the porcelain format', () => {
  const shop = { namespace: 'shop', prefix: 'shop/shop-' };
  expect(Names.branchName('cart')).toBe('clutch/cart');
  expect(Names.branchName('cart', undefined, shop)).toBe('shop/cart');
  expect(Names.branchName('cart', 'CL-201b')).toBe('clutch/cl-201b-cart');
  expect(Names.branchName('cart', 'SHOP-201b', shop)).toBe('shop/shop-201b-cart');
  // An issue id from .clutch/issues takes the project's prefix, so auto-merge knows the branch.
  expect(Names.branchName('cart', 'CL-201', shop)).toBe('shop/shop-201-cart');
  // Issue ids reach 4 digits, such as CL-1002.
  expect(Names.branchName('cart', 'CL-1002')).toBe('clutch/cl-1002-cart');
  // A prefix with no namespace keeps an id branch out of the namespace.
  expect(Names.branchName('cart', 'SHOP-201', { namespace: 'shop', prefix: 'shop-' })).toBe(
    'shop-201-cart',
  );
  expect(() => Names.branchName('cart', 'cl-1')).toThrow('--issue takes an id such as CL-201');
  expect(() => Names.branchName('cart', 'CL-20')).toThrow('--issue takes an id such as CL-201');
  expect(Names.issueOf('clutch/cl-201b-cart')).toBe('CL-201b');
  expect(Names.issueOf('shop/shop-201b-cart')).toBe('SHOP-201b');
  expect(Names.issueOf('shop-201-cart')).toBe('SHOP-201');
  expect(Names.issueOf('feature/x')).toBeNull();
  // A ticket number has 4 digits, so a ticket branch names no issue.
  expect(Names.issueOf('clutch/cl-1000-fix')).toBeNull();
  expect(Names.issueOf('shop/shop-1000-fix')).toBeNull();
  expect(
    GitBackend.parsePorcelain(
      'worktree /r\nHEAD abc\nbranch refs/heads/main\n\nworktree /r2\nHEAD def\ndetached\n\nworktree /bare\nbare\n',
    ),
  ).toEqual([
    { path: '/r', head: 'abc', branch: 'main', bare: false },
    { path: '/r2', head: 'def', branch: null, bare: false },
  ]);
});

test('worktree list --json prints the checkouts, and a bad slug or action exits 1 with the fix', async () => {
  await using repo = await GitRepo.gitRepo({ 'clutch.yaml': config });
  const output: string[] = [];
  const errors: string[] = [];
  const { log, error } = console;
  console.log = (line: string) => output.push(line);
  console.error = (line: string) => errors.push(line);
  try {
    expect(await worktreeCommand(['list', '--json'], repo.root)).toBe(0);
    expect(await worktreeCommand(['new', 'Bad Slug', '--base', 'main'], repo.root)).toBe(1);
    expect(await worktreeCommand(['tidy'], repo.root)).toBe(1);
  } finally {
    console.log = log;
    console.error = error;
  }
  expect(JSON.parse(defined(output[0]))).toEqual([
    expect.objectContaining({ path: repo.root, branch: 'main', main: true }),
  ]);
  expect(errors[0]).toContain('Give a slug of lower case letters');
  expect(errors[1]).toContain('clutch worktree new <slug>');
});

/** A repository with one task checkout, `task`, and the steps of `rm` with the server stop recorded. */
async function withTask() {
  const repo = await GitRepo.gitRepo({
    'clutch.yaml': config.replace("setup: ['touch setup-ran']", 'setup: []'),
  });
  const settings = await Settings.worktreeSettings(repo.root);
  const backend = GitBackend.gitBackend(repo.root);
  const made = await newWorktree(
    { repoRoot: repo.root, slug: 'task', base: 'main', settings },
    steps(backend).value,
  );
  const stopped: string[] = [];
  const log: string[] = [];
  const rm = (force = false) =>
    removeWorktree(
      { slug: 'task', force, base: 'main', settings },
      {
        backend,
        stopServers: (cwd) => {
          stopped.push(cwd);
          return Promise.resolve(true);
        },
        log: (line) => log.push(line),
      },
    );
  const branches = () => Git.gitOrThrow(repo.root, 'branch', '--list', 'shop/task');
  return { repo, made, rm, stopped, log, branches };
}

test('rm refuses a dirty checkout without --force, and stops nothing', async () => {
  const { repo, made, rm, stopped } = await withTask();
  await using _repo = repo;
  await writeFile(path.join(made.path, 'scratch.txt'), 'dirty\n');
  await expect(rm()).rejects.toThrow('has uncommitted changes');
  expect(stopped).toEqual([]);
  expect(await Bun.file(path.join(made.path, 'scratch.txt')).exists()).toBe(true);
});

test('rm refuses commits that no remote holds, and --force removes the checkout but keeps the branch', async () => {
  const { repo, made, rm, stopped, log, branches } = await withTask();
  await using _repo = repo;
  await writeFile(path.join(made.path, 'work.txt'), 'work\n');
  await GitRepo.commitAll(made.path, 'Work');
  await expect(rm()).rejects.toThrow('shop/task has 1 commit(s) that no remote holds');
  await rm(true);
  expect(stopped).toEqual([made.path]);
  expect(await Bun.file(path.join(made.path, 'work.txt')).exists()).toBe(false);
  expect(await branches()).toContain('shop/task');
  expect(log).toContain('Kept shop/task, which is not merged into main.');
});

test('rm stops the servers, removes a clean checkout, and deletes a merged branch', async () => {
  const { repo, made, rm, stopped, log, branches } = await withTask();
  await using _repo = repo;
  await writeFile(path.join(made.path, 'done.txt'), 'done\n');
  await GitRepo.commitAll(made.path, 'Done');
  await Git.gitOrThrow(repo.root, 'merge', '--quiet', '--ff-only', 'shop/task');
  await rm();
  expect(stopped).toEqual([made.path]);
  expect(await branches()).toBe('');
  expect(log).toContain('Deleted shop/task, which is merged into main.');
  await expect(rm()).rejects.toThrow('No checkout at');
});
