import { expect, test } from 'bun:test';

import * as AuthStore from '@/lib/auth-store';

test('auth store persists, trims, and clears bearer tokens through the fallback store', async () => {
  await AuthStore.setAuthToken(null);
  expect(await AuthStore.getAuthToken()).toBeNull();

  await AuthStore.setAuthToken('  session-token-123  ');
  expect(await AuthStore.getAuthToken()).toBe('session-token-123');

  await AuthStore.setAuthToken('   ');
  expect(await AuthStore.getAuthToken()).toBeNull();

  await AuthStore.setAuthToken('next-token');
  expect(await AuthStore.getAuthToken()).toBe('next-token');

  await AuthStore.setAuthToken(null);
  expect(await AuthStore.getAuthToken()).toBeNull();
});
