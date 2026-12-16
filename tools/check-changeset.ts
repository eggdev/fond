import * as CheckBase from '@tools/check-base';
import * as Changeset from '@tools/release/changeset';

/**
 * Each change carries a changeset that says its bump, and the next release
 * folds them into a version. This check compares the working tree with the
 * same base commit as check-migrations. A change to the tracker alone needs
 * none, and neither does a release on main, which consumes changesets. See
 * docs/contributing/setup/releases.md.
 */
function git(root: string, ...args: string[]) {
  const run = Bun.spawnSync(['git', '-C', root, ...args]);
  return run.exitCode === 0 ? run.stdout.toString().trim() : '';
}

const exempt = (file: string) =>
  file.startsWith('.clutch/') || file.startsWith(`${Changeset.changesetDir}/`);

/** The subject of the commit that `bun run release` pushes, with its version. */
const releaseSubject = /^chore\(release\): v(\d+\.\d+\.\d+)$/u;

/**
 * Whether `commit` is a release commit: its subject names the version that its
 * root package.json holds. Anyone may push it, so the author does not count.
 */
function isReleaseCommit(root: string, commit: string, subject: string) {
  const version = releaseSubject.exec(subject)?.[1];
  if (!version) {
    return false;
  }
  try {
    return (
      (JSON.parse(git(root, 'show', `${commit}:package.json`)) as { version?: string }).version ===
      version
    );
  } catch {
    return false;
  }
}

/** The files a release writes: the changelog, the root version and the consumed changesets. */
function releaseOutput(status: string, file: string) {
  if (file.startsWith(`${Changeset.changesetDir}/`)) {
    return status === 'D';
  }
  return status === 'M' && (file === 'CHANGELOG.md' || file === 'package.json');
}

/**
 * The commits on the first-parent line of the remote default branch after
 * `base`. `bun run release` pushes straight to that branch, so a release never
 * arrives in a pull request. A commit off this line, such as one on a PR
 * branch, is never a release, whatever its subject.
 */
function mainLine(root: string, base: string) {
  for (const ref of ['origin/HEAD', 'origin/main']) {
    if (git(root, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`)) {
      return new Set(
        git(root, 'rev-list', '--first-parent', `${base}..${ref}`).split('\n').filter(Boolean),
      );
    }
  }
  return new Set<string>();
}

/** Whether the root package.json differs from `base` only in its version, in the working tree. */
async function versionOnly(root: string, base: string) {
  try {
    const before = JSON.parse(git(root, 'show', `${base}:package.json`)) as Record<string, unknown>;
    const after = (await Bun.file(`${root}/package.json`).json()) as Record<string, unknown>;
    return (
      JSON.stringify({ ...before, version: null }) === JSON.stringify({ ...after, version: null })
    );
  } catch {
    return false;
  }
}

/**
 * Whether the range from `base` only releases. It touches release output and
 * the tracker alone, changes only the version of package.json, and each of
 * its commits is a release commit on the first-parent line of the remote
 * default branch. Code, a new file, an untracked file, another package.json
 * change or a commit of a pull request is never a release.
 */
async function onlyReleases(root: string, base: string, untracked: string[]) {
  const changes = git(root, 'diff', '--name-status', '--no-renames', base)
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t') as [string, string]);
  if (
    untracked.length > 0 ||
    !changes.every(
      ([status, file]) => file.startsWith('.clutch/') || releaseOutput(status, file),
    ) ||
    !(await versionOnly(root, base))
  ) {
    return false;
  }
  const onMain = mainLine(root, base);
  const commits = git(root, 'log', '--format=%H%x09%s', `${base}..HEAD`)
    .split('\n')
    .filter(Boolean);
  return (
    commits.length > 0 &&
    commits.every((line) => {
      const [commit = '', subject = ''] = line.split('\t');
      return onMain.has(commit) && isReleaseCommit(root, commit, subject);
    })
  );
}

export async function checkChangeset(root: string, base: string | null): Promise<string[]> {
  if (!base) {
    return [];
  }
  const changed = git(root, 'diff', '--name-only', base).split('\n').filter(Boolean);
  const untracked = git(root, 'ls-files', '--others', '--exclude-standard')
    .split('\n')
    .filter(Boolean);
  const files = [...changed, ...untracked];
  if (!files.some((file) => !exempt(file)) || (await onlyReleases(root, base, untracked))) {
    return [];
  }
  const name = await Changeset.packageName(root);
  for (const file of files.filter(
    (item) => item.startsWith(`${Changeset.changesetDir}/`) && item.endsWith('.md'),
  )) {
    const text = await Bun.file(`${root}/${file}`)
      .text()
      .catch(() => '');
    if (Changeset.parseChangeset(file, text, name)) {
      return [];
    }
  }
  return [
    `This change has no changeset in ${Changeset.changesetDir}/. Run mise exec -- bun run pr open, which writes one from the conventional PR title. Or add ${Changeset.changesetDir}/<name>.md with the frontmatter "clutch": patch, minor or major, and a one-line summary.`,
  ];
}

if (import.meta.main) {
  const root = process.cwd();
  const problems = await checkChangeset(root, CheckBase.findBase(root, process.env['CHECK_BASE']));
  if (problems.length > 0) {
    console.error(`Changeset check failed.\n${problems.join('\n')}`);
    process.exit(1);
  }
  console.log('The change carries a changeset, or needs none.');
}
