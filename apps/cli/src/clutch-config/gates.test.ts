import { expect, test } from 'bun:test';

import { validateClutchConfig } from '@/clutch-config/schema';

/** The gates of `bun run pr`: each one is optional and takes off, observe or enforce. */
const valid = {
  schemaVersion: 1,
  project: 'shop',
  template: { repo: 'eggdev/clutch' },
  capabilities: {},
};
const paths = (data: unknown) => validateClutchConfig(data).errors.map((error) => error.path);

test('verification, screens and proposals are optional and take off, observe or enforce', () => {
  expect(validateClutchConfig(valid).config?.verification).toBeUndefined();
  expect(
    validateClutchConfig({ ...valid, verification: { gate: 'enforce' } }).config?.verification,
  ).toEqual({ gate: 'enforce' });
  expect(paths({ ...valid, verification: { gate: 'on' } })).toEqual(['verification.gate']);
  const screens = { gate: 'observe' as const, paths: ['apps/app/**'], exclude: [] };
  expect(validateClutchConfig({ ...valid, screens }).config?.screens).toEqual(screens);
  const wrong = paths({ ...valid, screens: { gate: 'on', paths: 'x', shots: 2 } });
  expect(wrong.toSorted()).toEqual(['screens.gate', 'screens.paths', 'screens.shots']);
  expect(
    validateClutchConfig({ ...valid, proposals: { gate: 'observe' } }).config?.proposals,
  ).toEqual({ gate: 'observe' });
  expect(paths({ ...valid, proposals: { gate: 'strict', paths: [] } }).toSorted()).toEqual([
    'proposals.gate',
    'proposals.paths',
  ]);
});
