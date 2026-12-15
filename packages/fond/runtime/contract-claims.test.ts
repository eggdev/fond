import { expect, test } from 'bun:test';

import { fondClient } from '@repo/fond/runtime/client';
import { proveClaims } from '@repo/sync/testing/claims';

test('each command of the fond contract keeps the claims that the contract makes', () => {
  // Each command has at least two checks: a valid input is taken, and each limit refuses.
  const report = proveClaims(fondClient);
  expect(report.checked.length).toBeGreaterThanOrEqual(fondClient.contract.commands.length * 2);
});
