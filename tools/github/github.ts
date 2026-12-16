import type { Run } from '@tools/github/stack';

/**
 * A command of the Clutch CLI, through `tools/clutch.ts`. In Clutch that runs
 * the CLI source. In a project it runs the release binary that mise installs.
 */
export const clutch = (...args: string[]) => ['bun', 'tools/clutch.ts', ...args];

/** Runs a command and returns its trimmed output, or throws with its error. */
export async function must(run: Run, command: string[], options?: Parameters<Run>[1]) {
  const result = await run(command, options);
  if (!result.ok) {
    throw new Error(`${command.join(' ')} failed: ${result.err || result.out}`);
  }
  return result.out.trim();
}

/** One GitHub CLI call that must succeed. */
export const gh = (run: Run, ...args: string[]) => must(run, ['gh', ...args]);

/** Replaces the body of PR `pr` with the text of `file`. */
export async function setBody(run: Run, pr: string, file: string) {
  await must(run, [
    'gh',
    'api',
    '--method',
    'PATCH',
    `repos/{owner}/{repo}/pulls/${pr}`,
    '--field',
    `body=@${file}`,
    '--silent',
  ]);
}

export function defaultBranch(run: Run) {
  return must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'defaultBranchRef',
    '--jq',
    '.defaultBranchRef.name',
  ]);
}

/** The open PR whose head is `branch`, with its base. */
export async function prWithHead(run: Run, branch: string) {
  const out = await must(run, [
    'gh',
    'pr',
    'list',
    '--state',
    'open',
    '--head',
    branch,
    '--json',
    'number,baseRefName,url,isDraft',
  ]);
  const [found] = JSON.parse(out || '[]') as {
    number: number;
    baseRefName: string;
    url: string;
    isDraft: boolean;
  }[];
  return (
    found && {
      number: found.number,
      base: found.baseRefName,
      url: found.url,
      isDraft: found.isDraft,
    }
  );
}

/** The open PR whose base is `branch`, the one stacked on it. */
export async function prWithBase(run: Run, branch: string) {
  const out = await must(run, [
    'gh',
    'pr',
    'list',
    '--state',
    'open',
    '--base',
    branch,
    '--json',
    'number,headRefName',
  ]);
  const [found] = JSON.parse(out || '[]') as { number: number; headRefName: string }[];
  return found && { number: found.number, head: found.headRefName };
}

/** Waits and tells the time. Tests pass a clock that never sleeps. */
export type Clock = { sleep: (ms: number) => Promise<void>; now: () => number };

export const realClock: Clock = { sleep: (ms) => Bun.sleep(ms), now: () => Date.now() };

/** `30m`, `90s` or `2h` in milliseconds. */
export function duration(text: string) {
  const match = /^(\d+)(s|m|h)$/u.exec(text);
  if (!match) {
    throw new Error(`A duration is a number and s, m or h, such as 30m. Got ${text}.`);
  }
  return Number(match[1]) * { s: 1000, m: 60_000, h: 3_600_000 }[match[2] as 's' | 'm' | 'h'];
}
