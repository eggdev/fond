import { expect, test } from 'bun:test';

import { syncUrl } from '@/lib/server';

test('native requires an explicit valid API origin and derives its socket endpoint', () => {
  for (const origin of [undefined, '', '/api', 'http://', 'ftp://api.example.com']) {
    expect(() => syncUrl(origin)).toThrow();
  }
  expect(syncUrl('https://api.example.com')).toBe('wss://api.example.com/sync');
  expect(syncUrl('http://localhost:4000/')).toBe('ws://localhost:4000/sync');
});
