import { expect, test } from 'bun:test';
import path from 'node:path';

import * as BranchPrefix from '@/worktree/branch-prefix';

const here = path.join(import.meta.dir, 'branch-prefix.ts');
const tools = path.resolve(import.meta.dir, '../../../../tools/github/branch-prefix.ts');

test('the CLI reads the branch prefix by the same text as tools/github/branch-prefix.ts', async () => {
  expect(await Bun.file(here).text()).toBe(await Bun.file(tools).text());
});

test('worktree, tickets and metrics read one prefix from clutch.yaml', () => {
  const config = { project: 'My Shop', tickets: { prefix: 'SHOP' } };
  expect(BranchPrefix.branchPrefixOf(config)).toBe('my-shop/shop-');
  expect(BranchPrefix.branchNamespaceOf(config)).toBe('my-shop');
  expect(BranchPrefix.configuredBranchPrefix({ project: 'My Shop' })).toBe('my-shop/cl-');
  expect(BranchPrefix.configuredBranchPrefix({})).toBeUndefined();
});
