import type { Clock } from '@tools/github/github';
import type { Result, Run } from '@tools/github/stack';
import type { Released } from '@tools/release/publish';
import type { Checks, Verdict } from '@tools/sprig/checks';
import type { Commit } from '@tools/sprig/history';

/**
 * What one promoter tick works with. tools/sprig/sprig.ts passes the real
 * commands, and the tests pass fakes.
 */
export type Context = {
  /** Runs git and `gh`. Each git command names the clone with `-C`. */
  run: Run;
  /** The clean clone that the promoter runs from. */
  root: string;
  /** The repository, as `owner/name`. */
  repo: string;
  /** The default branch. */
  trunk: string;
  /** The login whose commit statuses count: local CI's. */
  login: string;
  clock: Clock;
  log: (line: string) => void;
  /** Asks local CI to run checks `jobs` at `sha`: `local-ci test <repo> <sha> <job...>`. It returns at once. */
  localCi: (sha: string, jobs: string[]) => Promise<Result>;
  /** Releases the default branch when it is still at `sha`. See tools/release/publish.ts. */
  release: (sha: string) => Promise<Released>;
  /** Deploys `sha`, the verified tip, through tools/deploy.ts. Returns the exit code. */
  deploy: (sha: string) => Promise<number>;
  /** Asks the owner one question with the needs-owner form. Repeated titles ask once. */
  ask: (title: string, body: string) => Promise<void>;
};

/** A commit of the range with its required checks and its verdict. */
export type Judged = Commit & {
  checks: Checks;
  /** The verdict of the commit's own checks. */
  own: Verdict;
  /** Its own verdict, or for a trusted commit with no verdict of its own, its parent's. */
  verdict: Verdict;
  /** A Sprig revert comes later in the range, so this red needs no more handling. */
  excused: boolean;
};

export const short = (sha: string) => sha.slice(0, 7);

export const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));
