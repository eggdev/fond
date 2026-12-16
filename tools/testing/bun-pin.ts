import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Test preload, wired in bunfig.toml before the others. A `bun test` run on any
 * Bun but the one `mise.toml` pins fails before a test runs. Another Bun brings
 * another JavaScript engine: the optimizing JIT of Bun 1.4.2 miscompiles the CSS
 * tokenizer in the StyleX transform once it is hot, so a whole `bun test apps/web`
 * run failed with "Invalid media query syntax" while each file passed alone.
 */

/** The Bun version that `mise.toml` pins, such as `1.4.5`. */
export function pinnedBun(miseToml: string) {
  return /^\s*bun\s*=\s*"([^"]+)"/mu.exec(miseToml)?.[1];
}

/** Why this Bun may not run the tests, or null when it is the pinned one or nothing is pinned. */
export function bunPinProblem(pinned: string | undefined, version: string, binary: string) {
  if (pinned === undefined || pinned === version) {
    return null;
  }
  return [
    `bun test ran on Bun ${version} (${binary}), but mise.toml pins Bun ${pinned}.`,
    'Run it through mise: mise exec -- bun test <path>.',
    'A bun that comes before mise on PATH runs in place of the pinned one.',
  ].join('\n');
}

const miseToml = path.resolve(import.meta.dirname, '../../mise.toml');
const problem = bunPinProblem(
  existsSync(miseToml) ? pinnedBun(readFileSync(miseToml, 'utf-8')) : undefined,
  Bun.version,
  process.execPath,
);
if (problem) {
  throw new Error(problem);
}
