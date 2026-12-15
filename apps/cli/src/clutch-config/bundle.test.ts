import { expect, test } from 'bun:test';

import { validateClutchConfig } from '@/clutch-config/schema';

const valid = {
  schemaVersion: 1,
  project: 'shop',
  template: { repo: 'eggdev/clutch' },
  capabilities: {},
};

test('bundle accepts a positive integer module budget', () => {
  expect(validateClutchConfig({ ...valid, bundle: { max_modules: 391 } }).config?.bundle).toEqual({
    max_modules: 391,
  });
  for (const max_modules of [0, -1, 1.5, '391']) {
    expect(validateClutchConfig({ ...valid, bundle: { max_modules } }).config).toBeUndefined();
  }
  expect(validateClutchConfig(valid).config).toBeDefined();
});
