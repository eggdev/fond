/**
 * Takes the screenshots of a PR's CI run as the baselines:
 *
 *   mise exec -- bun run visual pull <pr>
 *
 * CI is the only renderer. The `journeys` job uploads each changed or new
 * screenshot as the `visual-screenshots` artifact, at its baseline path, and
 * local CI keeps it under
 * `~/.local/state/local-ci/logs/<owner>__<repo>/<head>/journeys-artifacts/`.
 * This unzips the artifact of the PR's head commit into the checkout. Commit them, and give the reason in the PR
 * body. See docs/contributing/setup/verification.md#screenshots.
 */
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

import * as GithubCommand from '@tools/github/command';
import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

export const artifactName = 'visual-screenshots';

const usage = 'Usage: mise exec -- bun run visual pull <pr number>';

/** Each file under `folder`, as a path relative to it. */
async function filesIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)))
    .toSorted();
  return files;
}

/** A baseline path: a PNG in a `__screenshots__` folder, inside the repository. */
export const isBaseline = (file: string) =>
  /(?:^|\/)__screenshots__\/[^/]+\.png$/u.test(file) && !file.split('/').includes('..');

/** Copies each baseline in `from` to `root`. Returns the paths it added and changed. */
export async function copyShots(from: string, root: string) {
  const added: string[] = [];
  const changed: string[] = [];
  const files = await filesIn(from);
  for (const file of files.map((item) => item.split(path.sep).join('/'))) {
    if (!isBaseline(file)) {
      continue;
    }
    const shot = await readFile(path.join(from, file));
    const target = path.join(root, file);
    const current = await readFile(target).catch(() => null);
    if (current?.equals(shot)) {
      continue;
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, shot);
    (current ? changed : added).push(file);
  }
  return { added, changed };
}

export async function pull(
  run: Run,
  root: string,
  pr: string,
  log = console.log,
  stateDir = path.join(homedir(), '.local/state/local-ci'),
) {
  const head = await Github.must(run, [
    'gh',
    'pr',
    'view',
    pr,
    '--json',
    'headRefOid',
    '-q',
    '.headRefOid',
  ]);
  const repo = await Github.must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '-q',
    '.nameWithOwner',
  ]);
  const artifacts = path.join(
    stateDir,
    'logs',
    repo.replace('/', '__'),
    head,
    'journeys-artifacts',
  );
  const folder = await mkdtemp(path.join(tmpdir(), 'visual-pull-'));
  try {
    const files = await readdir(artifacts, { recursive: true }).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') {
          return [];
        }
        throw error;
      },
    );
    const zips = files.filter((file) => path.basename(file) === `${artifactName}.zip`);
    if (zips.length === 0) {
      log(
        `Local CI ${head} has no ${artifactName} artifact in ${artifacts}. Wait for the journeys job.`,
      );
      return 1;
    }
    for (const zip of zips) {
      await Github.must(run, ['unzip', '-o', path.join(artifacts, zip), '-d', folder]);
    }
    const { added, changed } = await copyShots(folder, root);
    for (const file of added) {
      log(`added    ${file}`);
    }
    for (const file of changed) {
      log(`changed  ${file}`);
    }
    log(
      added.length + changed.length === 0
        ? 'The baselines already match CI.'
        : `${added.length} added, ${changed.length} changed. Look at each one, commit them, and give the reason in the PR body.`,
    );
    return 0;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [action, pr] = process.argv.slice(2);
  if (action !== 'pull' || !pr || !/^\d+$/u.test(pr)) {
    console.error(usage);
    process.exit(2);
  }
  try {
    process.exitCode = await pull(
      GithubCommand.retrying,
      path.resolve(import.meta.dir, '../..'),
      pr,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
