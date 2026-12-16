import { expect, test } from 'bun:test';

import { validateClutchConfig } from '@/clutch-config/schema';

/** The `sprig` block that `bun run pr land` and the promoter read. */
const valid = {
  schemaVersion: 1,
  project: 'shop',
  template: { repo: 'eggdev/clutch' },
  capabilities: {},
};
const paths = (data: unknown) => validateClutchConfig(data).errors.map((error) => error.path);

test('sprig is optional and takes land, a verified branch, a check command and the checks of main', () => {
  expect(validateClutchConfig(valid).config?.sprig).toBeUndefined();
  const sprig = {
    land: 'medium' as const,
    verified: 'verified',
    check: ['bun', 'run', 'validate'],
    main_checks: ['validate', 'journeys'],
  };
  expect(validateClutchConfig({ ...valid, sprig }).config?.sprig).toEqual(sprig);
  expect(validateClutchConfig({ ...valid, sprig: {} }).config?.sprig).toEqual({});
  expect(paths({ ...valid, sprig: { land: 'high' } })).toEqual(['sprig.land']);
  expect(paths({ ...valid, sprig: { land: 'low', verified: 'has space' } })).toEqual([
    'sprig.verified',
  ]);
  expect(paths({ ...valid, sprig: { check: [] } })).toEqual(['sprig.check']);
  expect(paths({ ...valid, sprig: { check: 'bun run validate' } })).toEqual(['sprig.check']);
  expect(paths({ ...valid, sprig: { land: 'low', push: true } })).toEqual(['sprig.push']);
  expect(paths({ ...valid, sprig: { main_checks: [] } })).toEqual(['sprig.main_checks']);
});
