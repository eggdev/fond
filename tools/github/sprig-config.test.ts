import { expect, test } from 'bun:test';

import * as SprigConfig from '@tools/github/sprig-config';

test('sprig is off without the block, and land reaches only the tiers up to its step', () => {
  expect(SprigConfig.parseSprig('')).toEqual({
    land: 'off',
    verified: 'verified',
    check: ['mise', 'exec', '--', 'bun', 'run', 'validate'],
    mainChecks: [],
  });
  expect(
    SprigConfig.parseSprig(
      'sprig:\n  land: low\n  verified: green\n  check: [bun, test]\n  main_checks: [journeys]\n',
    ),
  ).toEqual({
    land: 'low',
    verified: 'green',
    check: ['bun', 'test'],
    mainChecks: ['journeys'],
  });
  expect(() => SprigConfig.parseSprig('sprig:\n  main_checks: journeys\n')).toThrow(
    'sprig.main_checks must be a list of status check names.',
  );
  expect(() => SprigConfig.parseSprig('sprig:\n  land: high\n')).toThrow(
    'sprig.land must be one of off, low, medium.',
  );
  expect(() => SprigConfig.parseSprig('sprig:\n  check: bun test\n')).toThrow(
    'sprig.check must be a list',
  );
  expect(SprigConfig.landable('off', 'low')).toBe(false);
  expect(SprigConfig.landable('low', 'low')).toBe(true);
  expect(SprigConfig.landable('low', 'medium')).toBe(false);
  expect(SprigConfig.landable('medium', 'medium')).toBe(true);
  expect(SprigConfig.landable('medium', 'high')).toBe(false);
  expect(SprigConfig.landable('medium', 'one-way-door')).toBe(false);
});
