import { expect, test } from 'bun:test';

import { withoutNetwork } from '@repo/sync/testing/without-network';

test('a warm render rejects network access and restores the original global after failure', async () => {
  const original = fetch;
  await expect(withoutNetwork(() => fetch('https://example.invalid'))).rejects.toThrow(
    'fetch ran during a warm render.',
  );
  expect(fetch).toBe(original);
});

test('a warm render also fails when the code swallows its network error', async () => {
  await expect(
    withoutNetwork(async () => {
      try {
        await fetch('https://example.invalid');
      } catch {
        return 'caught';
      }
      return 'unexpected';
    }),
  ).rejects.toThrow('A warm screen made network calls: fetch.');
});
