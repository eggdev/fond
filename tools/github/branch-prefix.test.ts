import { expect, test } from 'bun:test';

import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import * as BranchPrefix from '@tools/github/branch-prefix';

const person = { login: 'eggdev', is_bot: false };

test('pr.branchPrefix wins, then the sanitized project and ticket prefix, then clutch/cl-', () => {
  expect(BranchPrefix.branchPrefixOf({ pr: { branchPrefix: 'shop-' }, project: 'shop' })).toBe(
    'shop-',
  );
  expect(BranchPrefix.branchPrefixOf({ project: 'My Shop!', tickets: { prefix: 'SHOP' } })).toBe(
    'my-shop/shop-',
  );
  // With no ticket prefix, the letters of the issue ids stand in.
  expect(BranchPrefix.branchPrefixOf({ project: 'shop' })).toBe('shop/cl-');
  expect(BranchPrefix.branchPrefixOf(null)).toBe(BranchPrefix.defaultBranchPrefix);
  expect(BranchPrefix.configuredBranchPrefix({ tickets: { prefix: 'SHOP' } })).toBeUndefined();
  // A key of the wrong type counts as missing, as a hand-edited clutch.yaml may have one.
  expect(
    BranchPrefix.configuredBranchPrefix({ pr: { branchPrefix: 7 }, project: ['x'], tickets: 'SH' }),
  ).toBeUndefined();
  expect(BranchPrefix.branchPrefixOf({ project: '--Shop  Front--' })).toBe('shop-front/cl-');
  expect(BranchPrefix.branchPrefixOf({ project: '!!!' })).toBe(BranchPrefix.defaultBranchPrefix);
});

test('a branch with no id goes in the namespace, and one with an id starts with the prefix', () => {
  expect(BranchPrefix.branchNamespaceOf({ pr: { branchPrefix: 'shop/shop-' } })).toBe('shop');
  expect(BranchPrefix.branchNamespaceOf({ pr: { branchPrefix: 'shop-' }, project: 'Shop' })).toBe(
    'shop',
  );
  expect(BranchPrefix.branchNamespaceOf({ project: 'Shop' })).toBe('shop');
  expect(BranchPrefix.branchNamespaceOf({})).toBe('clutch');
  expect(BranchPrefix.branchNamespaceOf({ pr: { branchPrefix: 'team/shop/shop-' } })).toBe(
    'team/shop',
  );
  expect(BranchPrefix.idBranch('shop/shop-', 'SHOP-1000', 'cart')).toBe('shop/shop-1000-cart');
  expect(BranchPrefix.idBranch('shop/shop-', 'CL-201b', 'cart')).toBe('shop/shop-201b-cart');
  expect(BranchPrefix.idBranch('shop-', 'SHOP-1000', 'cart')).toBe('shop-1000-cart');
});

test('each branch that the worktree and dispatch make is an agent PR to auto-merge and babysit', () => {
  const configs = [
    { project: 'shop', tickets: { prefix: 'SHOP' }, pr: { branchPrefix: 'shop/shop-' } },
    { project: 'shop', tickets: { prefix: 'SHOP' }, pr: { branchPrefix: 'shop-' } },
    { project: 'Shop Front', tickets: { prefix: 'SF' } },
    { project: 'shop' },
    {},
  ];
  for (const config of configs) {
    const prefix = BranchPrefix.branchPrefixOf(config);
    for (const id of ['CL-201', 'CL-1002', 'SHOP-1000']) {
      const headRefName = BranchPrefix.idBranch(prefix, id, 'cart');
      expect(AutoMergeRules.isAgentPr({ headRefName, author: person }, prefix)).toBe(true);
    }
  }
  const shop = BranchPrefix.branchPrefixOf({ project: 'shop', tickets: { prefix: 'SHOP' } });
  expect(AutoMergeRules.isAgentPr({ headRefName: 'clutch/cl-1000-x', author: person }, shop)).toBe(
    false,
  );
});
