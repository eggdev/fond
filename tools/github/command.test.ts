import { expect, test } from 'bun:test';
import path from 'node:path';

import * as GithubCommand from '@tools/github/command';

test('the shared process runner captures streams, exit status, cwd and per-call environment', async () => {
  const result = await GithubCommand.runCommand(
    [
      process.execPath,
      '-e',
      "process.stdout.write(process.cwd() + '\\n'); process.stderr.write(process.env.CLUTCH_RUN_TEST + '\\n'); process.exit(7)",
    ],
    { env: { CLUTCH_RUN_TEST: 'isolated override' } },
  );
  expect(result).toEqual({
    ok: false,
    out: `${path.resolve(import.meta.dir, '../..')}\n`,
    err: 'isolated override\n',
  });
  expect(process.env['CLUTCH_RUN_TEST']).toBeUndefined();
  expect(
    await GithubCommand.runCommand([process.execPath, '-e', 'process.exit(0)'], { inherit: true }),
  ).toEqual({
    ok: true,
    out: '',
    err: '',
  });
});
