import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import * as MainChecks from '@tools/github/main-checks';

test('the required checks are the rules of the branch', async () => {
  const bare = FakeRun.fake([
    ['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }],
  ]);
  expect(await MainChecks.requiredChecks(bare.run, 'acme/shop', 'main')).toEqual(['validate']);
});

test('the checks of main are the required checks and the checks that run after the merge, once each', async () => {
  const bare = FakeRun.fake([
    ['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }],
  ]);
  expect(
    await MainChecks.mainChecks(bare.run, 'acme/shop', 'main', ['validate', 'journeys', 'secrets']),
  ).toEqual(['validate', 'journeys', 'secrets']);
  expect(await MainChecks.mainChecks(bare.run, 'acme/shop', 'main', [])).toEqual(['validate']);
});
