import path from 'node:path';

import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/** A first-parent commit of the default branch, as the promoter reads it. */
export type Commit = {
  sha: string;
  parents: string[];
  subject: string;
  message: string;
  /** The `Key: value` trailers that Sprig reads, such as `Sprig-Land` and `Sprig-Revert`. */
  trailers: Record<string, string>;
  /** A release or tracker commit that changes only release output. See `trustedChange`. */
  trusted: boolean;
};

/** The trailers that Sprig writes and reads. */
const trailerKeys = /^(Sprig-Land|Sprig-Revert|Risk|Issue|Reason): (.+)$/u;

function trailersOf(message: string) {
  return Object.fromEntries(
    message
      .split('\n')
      .map((line) => trailerKeys.exec(line.trim()))
      .filter((match) => match !== null)
      .map((match) => [match[1] ?? '', (match[2] ?? '').trim()]),
  );
}

/** The commits that tools/release/publish.ts makes. */
const releaseSubject = /^chore\((release|tracker)\): /u;

/** A changed line of a package.json that only moves its version. */
const versionLine = /^[+-]\s*"version":\s*"[^"]*",?\s*$/u;

/**
 * Whether `commit` changes only release output: CHANGELOG.md, the version
 * fields of package.json files, .changeset/ and .clutch/TRACKER.md. Such a
 * commit inherits the verdict of its parent, because no check reads that
 * output differently.
 */
async function trustedChange(run: Run, root: string, sha: string) {
  const git = (...args: string[]) => Github.must(run, ['git', '-C', root, ...args]);
  const names = await git('diff', '--name-only', `${sha}^1`, sha);
  const files = names.split('\n').filter(Boolean);
  for (const file of files) {
    if (
      file === 'CHANGELOG.md' ||
      file === '.clutch/TRACKER.md' ||
      file.startsWith('.changeset/')
    ) {
      continue;
    }
    if (path.basename(file) !== 'package.json') {
      return false;
    }
    const diff = await git('diff', '--unified=0', `${sha}^1`, sha, '--', file);
    const changed = diff
      .split('\n')
      .filter((line) => /^[+-]/u.test(line) && !/^(\+\+\+|---) /u.test(line));
    if (!changed.every((line) => versionLine.test(line))) {
      return false;
    }
  }
  return true;
}

/** The first-parent commits after `base` up to `tip`, oldest first. */
export async function firstParents(run: Run, root: string, base: string, tip: string) {
  const out = await Github.must(run, [
    'git',
    '-C',
    root,
    'log',
    '--first-parent',
    '--reverse',
    '--format=%H%x1f%P%x1f%B%x1e',
    `${base}..${tip}`,
  ]);
  const commits: Commit[] = [];
  for (const record of out.split('\u001E')) {
    const [sha = '', parents = '', message = ''] = record.trim().split('\u001F');
    if (!sha) {
      continue;
    }
    const text = message.trim();
    const subject = text.split('\n')[0] ?? '';
    commits.push({
      sha,
      parents: parents.split(' ').filter(Boolean),
      subject,
      message: text,
      trailers: trailersOf(text),
      trusted: releaseSubject.test(subject) && (await trustedChange(run, root, sha)),
    });
  }
  return commits;
}

/** The pull request that a GitHub merge commit merged, or null. */
export function pullOf(commit: Commit) {
  return /^Merge pull request #(\d+) /u.exec(commit.subject)?.[1] ?? null;
}

/** Whether `commit` reverts another commit. A revert is never reverted on its own. */
export function isRevert(commit: Commit) {
  return (
    Boolean(commit.trailers['Sprig-Revert']) ||
    commit.subject.startsWith('Revert "') ||
    /^Merge pull request #\d+ from \S+\/revert\//u.test(commit.subject) ||
    /^revert(\(.+\))?!?:/iu.test(commit.subject)
  );
}
