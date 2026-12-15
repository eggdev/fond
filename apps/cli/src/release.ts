import * as Git from '@/git';

const releaseTag = /^v(\d+)\.(\d+)\.(\d+)$/u;

/** The newest `vX.Y.Z` tag in `tags`, or null. */
export function newestRelease(tags: string[]) {
  const versions = tags.flatMap((tag) => {
    const match = releaseTag.exec(tag.trim());
    if (!match) {
      return [];
    }
    const [, major, minor, patch] = match;
    if (major === undefined || minor === undefined || patch === undefined) {
      return [];
    }
    return [{ tag: tag.trim(), major: Number(major), minor: Number(minor), patch: Number(patch) }];
  });
  versions.sort((a, b) => b.major - a.major || b.minor - a.minor || b.patch - a.patch);
  return versions[0]?.tag ?? null;
}

/**
 * The latest Clutch release in the Clutch checkout `template`: its newest
 * `vX.Y.Z` tag. Every merge to main is a release, so this is the newest Clutch
 * that a project can take. It reads the local tags and never fetches.
 */
export async function latestRelease(template: string) {
  const tags = await Git.git(template, 'tag', '--list', 'v*');
  const tag = tags.ok ? newestRelease(tags.out.split('\n')) : null;
  if (!tag) {
    throw new Error(`${template} has no Clutch release tag. Run git fetch --tags there.`);
  }
  return tag;
}

/** The release tag of `commit` in `template`, or null when the commit is not a release. */
export async function releaseAt(template: string, commit: string) {
  const tags = await Git.git(template, 'tag', '--points-at', commit, '--list', 'v*');
  return tags.ok ? newestRelease(tags.out.split('\n')) : null;
}
