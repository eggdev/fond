import { expect, test } from 'bun:test';
import path from 'node:path';

import { nativeRelease } from '@tools/journeys/native-release';

const root = path.join(import.meta.dir, '../..');

test('the release build embeds the API at the device port, and the health check reads the API here', async () => {
  const builds: ReadonlyArray<string>[] = [];
  const checked: string[] = [];
  const runs: (string | undefined)[] = [];
  const code = await nativeRelease(root, {
    port: 11_355,
    up: (url) => {
      checked.push(url);
      // Metro is down and the API is up, as the verification needs.
      return Promise.resolve(!/(?:^|\.)native\./u.test(new URL(url).hostname));
    },
    build: ({ args }) => {
      builds.push(args);
      return Promise.resolve(0);
    },
    run: (_, __, options) => {
      runs.push(options?.journey);
      return Promise.resolve(0);
    },
  });
  expect(code).toBe(0);
  const api = checked.find((url) => url.includes('api.'));
  expect(new URL(api ?? '').port).not.toBe('11355');
  const origin = builds[0]?.[builds[0].indexOf('--api-origin') + 1];
  expect(origin).toBe(`${new URL(api ?? '').protocol}//${new URL(api ?? '').hostname}:11355`);
  expect(runs).toEqual(['workout-open']);
});
