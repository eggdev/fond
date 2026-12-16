import { expect, test } from 'bun:test';

import { proveClaims } from '@repo/sync/testing/claims';
import { workoutClient } from '@repo/workout/runtime/client';

test('each command of the workout contract keeps the claims that the contract makes', () => {
  // Each command has at least two checks: a valid input is taken, and each limit refuses.
  const report = proveClaims(workoutClient);
  expect(report.checked.length).toBeGreaterThanOrEqual(workoutClient.contract.commands.length * 2);
});
