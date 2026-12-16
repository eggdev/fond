import { expect, test } from 'bun:test';
import path from 'node:path';

import * as BunPin from '@tools/testing/bun-pin';
import { inRepo } from '@tools/testing/in-repo';

test('the pin is the bun line of mise.toml', () => {
  expect(BunPin.pinnedBun('[tools]\ngh = "2.103.3"\nbun = "1.4.5"\nnode = "24.15.0"\n')).toBe(
    '1.4.5',
  );
  expect(BunPin.pinnedBun('[tools]\nnode = "24.15.0"\n')).toBeUndefined();
});

test('the pinned bun runs the tests, and so does any bun when none is pinned', () => {
  expect(BunPin.bunPinProblem('1.4.5', '1.4.5', '/usr/bin/bun')).toBeNull();
  expect(BunPin.bunPinProblem(undefined, '1.4.2', '/usr/bin/bun')).toBeNull();
});

test('another bun is refused with the binary that ran and the fix', () => {
  expect(BunPin.bunPinProblem('1.4.5', '1.4.2', '/home/me/.local/bin/bun')).toBe(
    [
      'bun test ran on Bun 1.4.2 (/home/me/.local/bin/bun), but mise.toml pins Bun 1.4.5.',
      'Run it through mise: mise exec -- bun test <path>.',
      'A bun that comes before mise on PATH runs in place of the pinned one.',
    ].join('\n'),
  );
});

/** Runs a one-test file under the preload, in a repository whose `mise.toml` pins `pinned`. */
async function runPinned(pinned: string) {
  const preload = await Bun.file(path.resolve(import.meta.dir, 'bun-pin.ts')).text();
  return inRepo(
    {
      'mise.toml': `[tools]\nbun = "${pinned}"\n`,
      'tools/testing/bun-pin.ts': preload,
      'fixture.test.ts': "import { test } from 'bun:test';\n\ntest('the fixture ran', () => {});\n",
    },
    (root) => {
      const run = Bun.spawnSync(
        [process.execPath, 'test', '--preload', './tools/testing/bun-pin.ts', './fixture.test.ts'],
        { cwd: root },
      );
      return { exitCode: run.exitCode, output: `${run.stdout}${run.stderr}` };
    },
  );
}

test('a bun test run on another bun fails before any test runs', async () => {
  const refused = await runPinned('0.0.1');
  expect(refused.exitCode).not.toBe(0);
  expect(refused.output).toContain(`bun test ran on Bun ${Bun.version}`);
  expect(refused.output).toContain('mise.toml pins Bun 0.0.1.');
  expect(refused.output).toContain(' 0 pass');

  const pinned = await runPinned(Bun.version);
  expect(pinned.exitCode).toBe(0);
  expect(pinned.output).toContain(' 1 pass');
});
