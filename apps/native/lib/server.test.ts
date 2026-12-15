import { expect, test } from 'bun:test';

import { apiOrigin, syncUrl } from '@/lib/server';

test('native requires an explicit valid API origin and derives its HTTP and socket endpoints', () => {
  for (const origin of [undefined, '', '/api', 'http://', 'ftp://api.example.com']) {
    expect(() => apiOrigin(origin)).toThrow();
    expect(() => syncUrl(origin)).toThrow();
  }
  expect(apiOrigin('https://api.example.com')).toBe('https://api.example.com');
  expect(apiOrigin('http://localhost:4000/')).toBe('http://localhost:4000');
  expect(syncUrl('https://api.example.com')).toBe('wss://api.example.com/sync');
  expect(syncUrl('http://localhost:4000/')).toBe('ws://localhost:4000/sync');
});
