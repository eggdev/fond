import { expect, test } from 'bun:test';

import { artifactKey } from '@tools/native/build-identity';

const fingerprint = 'a'.repeat(40);
const revision = 'b'.repeat(40);
const release = {
  fingerprint,
  revision,
  configuration: 'Release' as const,
  apiOrigin: 'https://api.example.com',
};

test('release artifacts identify embedded source and configuration independently of the native fingerprint', () => {
  expect(artifactKey({ fingerprint })).toBe(fingerprint);
  const key = artifactKey(release);
  expect(key).toMatch(/^release-[a-f0-9]{40}$/u);
  expect(artifactKey({ ...release })).toBe(key);
  expect(artifactKey({ ...release, revision: 'c'.repeat(40) })).not.toBe(key);
  expect(artifactKey({ ...release, apiOrigin: 'https://staging.example.com' })).not.toBe(key);
});

test('release configuration refuses missing source, credentials, paths and shell syntax', () => {
  expect(() => artifactKey({ ...release, revision: '' })).toThrow('source revision');
  for (const apiOrigin of [
    '',
    'file:///tmp/api',
    'https://user:pass@api.example.com',
    'https://api.example.com/path',
    "https://foo'bar.com",
    'https://api.example.com;echo',
    'https://$(id).example',
  ]) {
    expect(() => artifactKey({ ...release, apiOrigin })).toThrow();
  }
});
