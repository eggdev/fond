import { expect, test } from 'bun:test';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import * as NativeParts from '@tools/journeys/native-parts';
import { inRepo } from '@tools/testing/in-repo';

const runs = 'test-results/journeys/native/runs';

test('each run gets a folder of its own, keeps the earlier ones, and removes the oldest beyond ten', async () => {
  const earlier = Array.from({ length: 10 }, (_, day) => `2026-11-${day + 10}T10-00-00.000Z-ios`);
  // A folder that no run named is neither counted nor removed.
  const other = ['0000-notes', '1999-latest'];
  const folders = await inRepo({}, (root) => {
    for (const name of [...other, ...earlier]) {
      mkdirSync(path.join(root, runs, name), { recursive: true });
    }
    const made = NativeParts.runFolder(root, 'android', new Date('2026-11-30T10:00:00.000Z'));
    expect(path.relative(root, made)).toBe(`${runs}/2026-11-30T10-00-00.000Z-android`);
    return readdirSync(path.join(root, runs)).toSorted();
  });
  expect(folders).toEqual([...other, ...earlier.slice(1), '2026-11-30T10-00-00.000Z-android']);
});

/** A network over fake link and cut calls. `starts` is whether the first link starts the forward. */
function network(starts: boolean, cutFails = false) {
  const calls: string[] = [];
  const lines: string[] = [];
  const made = NativeParts.runNetwork(
    [{ url: 'http://api.x.localhost:1355', health: '/health' }],
    { log: (line) => lines.push(line) },
    () => {
      calls.push('link');
      return starts;
    },
    () => {
      calls.push('cut');
      if (cutFails) {
        throw new Error('Could not stop the forward of port 1355: denied');
      }
    },
  );
  return { made, calls, lines };
}

test('a run that found the forward of another run leaves it up', () => {
  const { made, calls } = network(false);
  made.close();
  expect(calls).toEqual(['link']);
});

test('a run that owns the forward cuts and restores it, and stops it at its end', () => {
  const { made, calls } = network(true);
  made.network.offline(true);
  made.network.offline(false);
  made.close();
  expect(calls).toEqual(['link', 'cut', 'link', 'cut']);
});

test('an offline step of a run that borrows the forward of another run fails, and leaves that forward up', () => {
  const { made, calls } = network(false);
  expect(() => made.network.offline(true)).toThrow(
    'Another run on this machine started the forward of the dev servers',
  );
  made.close();
  expect(calls).toEqual(['link']);
});

test('a cut that fails at the end only logs, so it never hides the result of the run', () => {
  const { made, lines } = network(true, true);
  made.close();
  expect(lines).toEqual(['Could not stop the forward of port 1355: denied']);
});

test('a debug run reaches its dev servers at their names and the device port, and a release run holds its own', () => {
  const root = path.join(import.meta.dir, '../..');
  const debug = NativeParts.runSettings(root, 11_355, false);
  const api = new URL(debug.tools?.url ?? '');
  // The tool calls run on this machine, so they keep the dev proxy port.
  expect(api.port).not.toBe('11355');
  expect(debug.arguments).toMatchObject({
    devApiOrigin: `${api.protocol}//${api.hostname}:11355`,
    RCT_packager_scheme: api.protocol.slice(0, -1),
    devOrganization: expect.stringMatching(/^journey-/u),
  });
  // The dev servers take their names from the root manifest, which kickoff renames.
  const { name } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf-8'));
  expect(debug.arguments.RCT_jsLocation).toEndWith(`native.${name}.localhost:11355`);
  const release = NativeParts.runSettings(root, undefined, true);
  expect(release.arguments).toEqual({});
  expect(release.tools?.headers).toEqual({});
});
