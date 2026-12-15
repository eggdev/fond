import path from 'node:path';

import { loadClutchConfig } from '@/clutch-config/load';
import * as BranchPrefix from '@/worktree/branch-prefix';

/**
 * The setup that a new checkout runs when `clutch.yaml` has no `worktree`
 * block. mise refuses a config file in a folder it has not seen, and the new
 * checkout's `mise.toml` comes from the same repository, so it is trusted
 * first. The install also installs the git hooks.
 */
export const defaultSetup = ['mise trust --quiet', 'mise exec -- bun install'];

/** The command that `clutch worktree new --check` runs when `worktree.check` is not set. */
export const defaultCheck = 'mise exec -- bun run validate';

export type WorktreeSettings = {
  /** The absolute folder that holds the task checkouts. */
  readonly root: string;
  readonly copy: ReadonlyArray<string>;
  readonly setup: ReadonlyArray<string>;
  readonly check: string;
  /** The namespace of a branch with no issue, such as `shop` for `shop/cart`. See `branchNamespaceOf`. */
  readonly branchNamespace: string;
  /** The prefix of a branch with an issue, such as `shop/shop-`. See `branchPrefixOf`. */
  readonly branchPrefix: string;
};

/**
 * The `worktree` block of `clutch.yaml` at `repoRoot`, with its paths resolved.
 * Without a block, the checkouts go in `../<repo>.worktrees`, nothing is
 * copied, the setup installs the dependencies, and the check is `validate`.
 */
export async function worktreeSettings(repoRoot: string): Promise<WorktreeSettings> {
  const loaded = await loadClutchConfig(repoRoot);
  if (loaded.kind === 'invalid') {
    throw new Error(
      `clutch.yaml is not valid: ${loaded.errors.map((error) => `${error.path}: ${error.message}`).join('; ')}`,
    );
  }
  const config = loaded.kind === 'loaded' ? loaded.config : undefined;
  const branchNamespace = BranchPrefix.branchNamespaceOf(config);
  const branchPrefix = BranchPrefix.branchPrefixOf(config);
  const block = config?.worktree;
  if (!block) {
    return {
      root: path.resolve(repoRoot, '..', `${path.basename(repoRoot)}.worktrees`),
      copy: [],
      setup: defaultSetup,
      check: defaultCheck,
      branchNamespace,
      branchPrefix,
    };
  }
  return {
    root: path.resolve(repoRoot, block.root),
    copy: block.copy,
    setup: block.setup,
    check: block.check ?? defaultCheck,
    branchNamespace,
    branchPrefix,
  };
}
