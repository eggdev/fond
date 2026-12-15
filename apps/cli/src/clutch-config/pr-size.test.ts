import { expect, test } from 'bun:test';

import { validateClutchConfig } from '@/clutch-config/schema';

/** The `pr_size.path_limits` that tools/check-scope.ts reads. */
const valid = {
  schemaVersion: 1,
  project: 'shop',
  template: { repo: 'eggdev/clutch' },
  capabilities: {},
};
const paths = (data: unknown) => validateClutchConfig(data).errors.map((error) => error.path);

test('pr_size takes path limits, each with a max, one or more globs and a reason', () => {
  const rule = { max: 4000, paths: ['packages/design-system/**'], reason: 'bundles' };
  expect(
    validateClutchConfig({ ...valid, pr_size: { path_limits: [rule] } }).config?.pr_size,
  ).toEqual({
    warn: 300,
    exclude: [],
    path_limits: [rule],
  });
  expect(paths({ ...valid, pr_size: { path_limits: [{ ...rule, paths: [] }] } })).toEqual([
    'pr_size.path_limits[0].paths',
  ]);
  expect(paths({ ...valid, pr_size: { path_limits: [{ max: 4000, paths: ['a/**'] }] } })).toEqual([
    'pr_size.path_limits[0].reason',
  ]);
});
