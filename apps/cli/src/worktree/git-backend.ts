import { stat } from 'node:fs/promises';
import nodePath from 'node:path';

import * as Git from '@/git';
import type { WorktreeBackend, WorktreeRecord } from '@/worktree/backend';

/**
 * True when the checkout at `path` has uncommitted or untracked changes. It
 * takes no optional lock, so it never rewrites the index, whose time `state`
 * reads as the last use.
 */
async function isDirty(path: string) {
  const status = await Git.git(path, '--no-optional-locks', 'status', '--porcelain');
  return status.ok && status.out.length > 0;
}

/** Parses `git worktree list --porcelain`: one block of `key value` lines per checkout. */
export function parsePorcelain(text: string) {
  return text
    .split('\n\n')
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const fields = new Map(
        block.split('\n').map((line) => {
          const space = line.indexOf(' ');
          return space === -1 ? [line, ''] : [line.slice(0, space), line.slice(space + 1)];
        }),
      );
      const branch = fields.get('branch');
      return {
        path: fields.get('worktree') ?? '',
        head: fields.get('HEAD') ?? '',
        branch: branch ? branch.replace(/^refs\/heads\//u, '') : null,
        bare: fields.has('bare'),
      };
    })
    .filter((entry) => entry.path && !entry.bare);
}

/** The worktree backend on plain `git worktree`, for the repository at `root`. */
export function gitBackend(root: string): WorktreeBackend {
  const list = async (): Promise<WorktreeRecord[]> => {
    const entries = parsePorcelain(await Git.gitOrThrow(root, 'worktree', 'list', '--porcelain'));
    return Promise.all(
      entries.map(async ({ path, head, branch }) => ({
        path,
        head,
        branch,
        dirty: await isDirty(path),
      })),
    );
  };
  return {
    async create({ branch, base, path }) {
      await Git.gitOrThrow(root, 'worktree', 'add', '--quiet', '-b', branch, path, base);
      const head = await Git.gitOrThrow(path, 'rev-parse', 'HEAD');
      return { path, branch, head, dirty: false };
    },
    list,
    async remove({ path, force }) {
      await Git.gitOrThrow(root, 'worktree', 'remove', ...(force ? ['--force'] : []), path);
    },
    async state({ path, branch, base }) {
      // Commits that neither the base nor any remote branch holds.
      const ahead = await Git.gitOrThrow(
        path,
        'rev-list',
        '--count',
        'HEAD',
        '--not',
        base,
        '--remotes',
      );
      const ancestor = branch
        ? await Git.git(root, 'merge-base', '--is-ancestor', branch, base)
        : null;
      const merged = ancestor?.ok ?? false;
      // A merge that conflicts, or a git too old for --write-tree, counts as not landed.
      const merge = await Git.git(path, 'merge-tree', '--write-tree', base, 'HEAD');
      const baseTree = await Git.gitOrThrow(path, 'rev-parse', `${base}^{tree}`);
      const gitDir = await Git.gitOrThrow(path, 'rev-parse', '--absolute-git-dir');
      const times = await Promise.all(
        ['HEAD', 'index', 'logs/HEAD'].map((file) =>
          stat(nodePath.join(gitDir, file)).then(
            (info) => info.mtimeMs,
            () => 0,
          ),
        ),
      );
      return {
        unpushed: Number(ahead),
        merged,
        landed: merge.ok && merge.out.split('\n')[0] === baseTree,
        lastUsed: new Date(Math.max(...times)),
      };
    },
    async deleteBranch(branch) {
      // The caller checked that the base holds the branch or all its changes, which -D does not re-check.
      await Git.gitOrThrow(root, 'branch', '-D', branch);
    },
  };
}
