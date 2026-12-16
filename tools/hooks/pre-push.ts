import * as CheckBase from '@tools/check-base';

/**
 * Git passes one line per pushed ref on stdin:
 * `<local ref> <local sha> <remote ref> <remote sha>`. A zero sha means a
 * deleted ref (local) or a new branch (remote).
 */
export type PushedRef = { localSha: string; remoteSha: string };
const zero = /^0+$/u;

export const parsePushedRefs = (stdin: string): PushedRef[] =>
  stdin
    .split('\n')
    .map((line) => line.trim().split(/\s+/u))
    .flatMap((parts) => {
      const [, localSha, , remoteSha] = parts;
      return parts.length === 4 && localSha !== undefined && remoteSha !== undefined
        ? [{ localSha, remoteSha }]
        : [];
    });

const git = (...args: string[]) => {
  const run = Bun.spawnSync(['git', ...args]);
  return run.exitCode === 0 ? run.stdout.toString().trim() : null;
};

/** The commit that a pushed ref is compared with: the remote's old tip, or the merge base of a new branch. */
function baseOf({ localSha, remoteSha }: PushedRef) {
  return zero.test(remoteSha) ? CheckBase.defaultBranchBase(process.cwd(), localSha) : remoteSha;
}

/** The paths that each pushed ref changes, or null when Git cannot list them. */
export function changedPaths(refs: PushedRef[]): string[] | null {
  const paths: string[] = [];
  for (const ref of refs) {
    if (zero.test(ref.localSha)) {
      continue;
    }
    const base = baseOf(ref);
    const listed = base
      ? git('diff', '--name-only', base, ref.localSha)
      : git('ls-tree', '-r', '--name-only', ref.localSha);
    if (listed === null) {
      return null;
    }
    paths.push(...listed.split('\n').filter(Boolean));
  }
  return paths;
}

/**
 * The command for a push: `validate --changed` against the base of the one
 * pushed ref, so it checks what the push changes, through Nx, within its
 * parallel limit. A push of several refs compares with the default branch.
 * A push that changes no path, such as a branch deletion, runs nothing.
 * Journeys run at `pr open` for the screens of a change, and on main after
 * the merge, never on a push.
 */
export function pushCommand(refs: PushedRef[], paths: string[] | null) {
  if (paths?.length === 0) {
    return [];
  }
  const pushed = refs.filter((ref) => !zero.test(ref.localSha));
  const base = pushed.length === 1 && pushed[0] ? baseOf(pushed[0]) : null;
  return [process.execPath, 'tools/validate.ts', '--changed', ...(base ? ['--base', base] : [])];
}

/** Nested Git fixtures must select their own repository, not the hook's. */
export function checkEnvironment(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const localVariables = git('rev-parse', '--local-env-vars');
  if (!localVariables) {
    throw new Error('Cannot isolate repository environment for push checks.');
  }
  const local = new Set(localVariables.split('\n'));
  return Object.fromEntries(Object.entries(environment).filter(([key]) => !local.has(key)));
}

if (import.meta.main) {
  const refs = parsePushedRefs(await Bun.stdin.text());
  const command = pushCommand(refs, changedPaths(refs));
  if (command.length === 0) {
    process.exit(0);
  }
  console.log(`pre-push: ${command.slice(1).join(' ')}`);
  const child = Bun.spawnSync(command, {
    env: { ...checkEnvironment(process.env), CI: '1' },
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (child.exitCode !== 0) {
    console.error(
      'pre-push: a check failed. Fix it, then push again. Never push with --no-verify.',
    );
    process.exit(1);
  }
}
