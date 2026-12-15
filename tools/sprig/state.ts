import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * What the promoter remembers between ticks, in `sprig/state.json` under the
 * clone's git common dir. Each tick reads it, acts once, and writes it. The
 * statuses on GitHub stay the source of truth: the state records only what
 * the promoter asked for, so it does not ask twice.
 */
export type State = {
  /**
   * The reruns that the promoter asked local CI for, by `<sha> <check>`, with
   * the time of the failed status that the rerun answers. A status newer than
   * it is the rerun's result.
   */
  reruns: Record<string, string>;
  /** The open search for the commit that turned `red` red. */
  bisect?: Bisect;
  /** When a tick first saw a red commit in the range, in milliseconds. */
  redSince?: number;
  /** The promoter asked the owner, and promotes nothing until main is green. */
  halt?: { red: string; reason: string; asked: string };
};

/**
 * A bisect over the first-parent commits after `good` up to `bad`, for the
 * checks `jobs` that failed twice at `red`. `probe` is the commit that local
 * CI tests, and `since` the time of its newest status before the request.
 */
export type Bisect = {
  red: string;
  jobs: string[];
  good: string;
  bad: string;
  probe?: string;
  since?: string;
};

/** The state file of the clone at `root`. */
export async function stateFile(run: Run, root: string) {
  const common = await Github.must(run, ['git', '-C', root, 'rev-parse', '--git-common-dir']);
  return path.join(path.resolve(root, common), 'sprig', 'state.json');
}

/** The state in `file`, or an empty state when the file is missing. */
export async function readState(file: string): Promise<State> {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf-8')) as Partial<State>;
    return { ...parsed, reruns: parsed.reruns ?? {} };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { reruns: {} };
    }
    throw error;
  }
}

/** Writes `state` to `file` in one rename, so a crash never leaves half a file. */
export async function writeState(file: string, state: State) {
  await mkdir(path.dirname(file), { recursive: true });
  const next = `${file}.${process.pid}`;
  await writeFile(next, `${JSON.stringify(state, null, 2)}\n`);
  await rename(next, file);
}
