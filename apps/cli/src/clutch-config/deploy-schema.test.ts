import { expect, test } from 'bun:test';

import { validateClutchConfig } from '@/clutch-config/schema';

const valid = {
  schemaVersion: 1,
  project: 'shop',
  template: { repo: 'eggdev/clutch' },
  capabilities: { root_agents_md: 'adopted' },
};

const paths = (input: unknown) =>
  validateClutchConfig(input)
    .errors.map((error) => error.path)
    .toSorted();

test('deploy accepts optional revision, verify and waitSeconds fields', () => {
  const deploy = {
    command: ['bun', 'run', 'deploy'],
    url: 'https://shop.example',
    revision: 'https://shop.example/health',
    verify: ['bun', 'scripts/smoke.ts'],
    waitSeconds: 90,
  };
  expect(validateClutchConfig({ ...valid, deploy }).config?.deploy).toEqual(deploy);
  expect(
    paths({
      ...valid,
      deploy: {
        command: ['bun', 'run', 'deploy'],
        url: 'https://shop.example',
        revision: 'http://shop.example/health',
        verify: [],
        waitSeconds: 0,
      },
    }),
  ).toEqual(['deploy.revision', 'deploy.verify', 'deploy.waitSeconds']);
});
