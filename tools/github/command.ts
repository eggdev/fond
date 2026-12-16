import path from 'node:path';

import * as GhRetry from '@tools/github/gh-retry';
import type { Run } from '@tools/github/stack';

const root = path.resolve(import.meta.dir, '../..');

/** Runs a command at the repository root, or at `cwd`, and returns its output. */
export const runCommand: Run = async (command, options) => {
  const proc = Bun.spawn(command, {
    cwd: options?.cwd ?? root,
    ...(options?.env ? { env: { ...process.env, ...options.env } } : {}),
    stdout: options?.inherit ? 'inherit' : 'pipe',
    stderr: options?.inherit ? 'inherit' : 'pipe',
  });
  const [out, err, code] = await Promise.all([
    options?.inherit ? '' : new Response(proc.stdout).text(),
    options?.inherit ? '' : new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { ok: code === 0, out, err };
};

/** The runner that auto-merge's scripts use: `runCommand`, with a `gh` read retried on a transient error. */
export const retrying = GhRetry.withRetry(runCommand);
