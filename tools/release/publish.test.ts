import { afterEach, beforeEach, expect, test } from 'bun:test';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkChangeset } from '@tools/check-changeset';
import * as Changeset from '@tools/release/changeset';
import * as Publish from '@tools/release/publish';

/**
 * Each test releases a real repository through a local bare remote, so the
 * push, the tag and the race are real git. A fake `gh` on the PATH answers the
 * GitHub calls and logs them, so no test reaches GitHub.
 */
let dir = '';
let remote = '';
/** Another clone that lands work on main, as merged PRs do. */
let seed = '';
/** The user's clone, which runs the release. */
let root = '';
let ghLog = '';
const realPath = process.env['PATH'];

function git(cwd: string, ...args: string[]) {
  const run = Bun.spawnSync(['git', '-C', cwd, ...args]);
  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')}: ${run.stderr.toString()}`);
  }
  return run.stdout.toString().trim();
}

function identify(cwd: string, email: string) {
  git(cwd, 'config', 'user.email', email);
  git(cwd, 'config', 'user.name', email.split('@')[0] ?? 'dev');
  git(cwd, 'config', 'commit.gpgsign', 'false');
  git(cwd, 'config', 'tag.gpgsign', 'false');
}

async function write(cwd: string, file: string, text: string) {
  await mkdir(path.dirname(path.join(cwd, file)), { recursive: true });
  await writeFile(path.join(cwd, file), text);
}

const changeset = (summary: string, bump: 'patch' | 'minor' = 'patch') => ({
  [`.changeset/${summary.replaceAll(/\W+/gu, '-')}.md`]: Changeset.changesetText(
    'shop',
    bump,
    summary,
  ),
});

/** Lands a commit on the remote's main from the seed clone. */
async function land(files: Record<string, string>, subject: string) {
  git(seed, 'pull', '--quiet', '--ff-only');
  for (const [file, text] of Object.entries(files)) {
    await write(seed, file, text);
  }
  git(seed, 'add', '--all');
  git(seed, 'commit', '--quiet', '--no-verify', '-m', subject);
  git(seed, 'push', '--quiet', '--no-verify', 'origin', 'HEAD:main');
}

/** A stand-in for the clutch CLI: the tracker lists the issue files. */
const trackerTool = `import { readdirSync, writeFileSync } from 'node:fs';
const ids = readdirSync('.clutch/issues').toSorted();
writeFileSync('.clutch/TRACKER.md', \`# Tracker\\n\\n\${ids.map((id) => \`- \${id}\`).join('\\n')}\\n\`);
`;

/**
 * The tracker step, which runs between the fetch and the push, that also
 * lands a PR with a changeset on main the first time it runs.
 */
const racingTool = (marker: string) => `import { existsSync, writeFileSync } from 'node:fs';
if (!existsSync(${JSON.stringify(marker)})) {
  writeFileSync(${JSON.stringify(marker)}, '');
  const git = (...args) => Bun.spawnSync(['git', '-C', ${JSON.stringify(seed)}, ...args]);
  git('pull', '--quiet', '--ff-only');
  writeFileSync(${JSON.stringify(path.join(seed, '.changeset/fix-second.md'))}, ${JSON.stringify(Changeset.changesetText('shop', 'patch', 'fix: second'))});
  git('add', '--all');
  git('commit', '--quiet', '--no-verify', '-m', 'fix: second');
  git('push', '--quiet', '--no-verify', 'origin', 'HEAD:main');
}
${trackerTool}`;

/** The calls that the fake `gh` got, one line each. */
const ghCalls = async () => {
  const text = await readFile(ghLog, 'utf-8').catch(() => '');
  return text.split('\n').filter(Boolean);
};

const remoteRef = (ref: string) => {
  const run = Bun.spawnSync(['git', '-C', remote, 'rev-parse', '--verify', '--quiet', ref]);
  return run.exitCode === 0 ? run.stdout.toString().trim() : null;
};
const subject = (ref = 'main') => git(remote, 'log', '-1', '--format=%s', ref);
const remoteFile = (file: string) => git(remote, 'show', `main:${file}`);
const today = () => new Date().toISOString().slice(0, 10);
const quiet = () => {};

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'publish-'));
  ghLog = path.join(dir, 'gh.log');
  const bin = path.join(dir, 'bin');
  await mkdir(bin);
  await writeFile(
    path.join(bin, 'gh'),
    `#!/bin/sh
printf '%s\\n' "$*" >> '${ghLog}'
case "$1 $2" in
  "repo view") echo acme/shop ;;
  "release create") if [ -f '${dir}/gh-fails' ]; then echo 'HTTP 401' >&2; exit 1; fi ;;
esac
`,
  );
  await chmod(path.join(bin, 'gh'), 0o755);
  process.env['PATH'] = `${bin}:${realPath}`;

  remote = path.join(dir, 'remote.git');
  git(dir, 'init', '--quiet', '--bare', '--initial-branch=main', remote);
  seed = path.join(dir, 'seed');
  git(dir, 'init', '--quiet', '--initial-branch=main', seed);
  identify(seed, 'dev@example.com');
  git(seed, 'remote', 'add', 'origin', remote);
  await write(
    seed,
    'package.json',
    `${JSON.stringify({ name: 'shop', version: '1.0.0' }, null, 2)}\n`,
  );
  await write(seed, 'CHANGELOG.md', '# Changelog\n');
  await write(seed, '.changeset/README.md', '# Changesets\n');
  await write(seed, 'tools/clutch.ts', trackerTool);
  await write(seed, '.clutch/issues/CL-001.md', '---\n');
  await write(seed, '.clutch/TRACKER.md', '# Tracker\n\n- CL-001.md\n');
  git(seed, 'add', '--all');
  git(seed, 'commit', '--quiet', '--no-verify', '-m', 'chore: start');
  git(seed, 'push', '--quiet', '--no-verify', '-u', 'origin', 'main');
  root = path.join(dir, 'user');
  git(dir, 'clone', '--quiet', remote, root);
  identify(root, 'owner@example.com');
});
afterEach(async () => {
  process.env['PATH'] = realPath;
  await rm(dir, { recursive: true, force: true });
});

test('a release consumes the changesets, pushes the commit and the tag, and publishes the GitHub release', async () => {
  await land(
    {
      ...changeset('feat: add the cart', 'minor'),
      ...changeset('fix: round the total'),
      '.clutch/issues/CL-002.md': '---\n',
    },
    'feat: add the cart',
  );
  const before = remoteRef('main');
  const userHead = git(root, 'rev-parse', 'HEAD');
  const result = await Publish.release({ root, log: quiet });

  expect(result).toEqual({
    outcome: 'released',
    version: '1.1.0',
    notes: `## 1.1.0 (${today()})\n\n### Features\n\n- feat: add the cart\n\n### Fixes and maintenance\n\n- fix: round the total\n`,
  });
  expect(subject()).toBe('chore(release): v1.1.0');
  expect(git(remote, 'log', '-1', '--format=%ae', 'main')).toBe('owner@example.com');
  expect(remoteRef('refs/tags/v1.1.0')).toBe(remoteRef('main'));
  expect(JSON.parse(remoteFile('package.json')).version).toBe('1.1.0');
  expect(remoteFile('CHANGELOG.md')).toContain(`## 1.1.0 (${today()})`);
  expect(remoteFile('.clutch/TRACKER.md')).toContain('- CL-002.md');
  expect(git(remote, 'ls-tree', '--name-only', 'main', '.changeset/')).toBe('.changeset/README.md');
  // The release names its repository, which gh resolves from the push remote.
  const calls = await ghCalls();
  expect(calls[0]).toBe(`repo view ${remote} --json nameWithOwner --jq .nameWithOwner`);
  expect(calls[1]).toMatch(
    /^release create v1\.1\.0 --repo acme\/shop --verify-tag --title v1\.1\.0 --notes-file \S+notes\.md$/u,
  );

  // The user's checkout and its worktrees are as they were.
  expect(git(root, 'rev-parse', 'HEAD')).toBe(userHead);
  expect(git(root, 'status', '--porcelain')).toBe('');
  expect(git(root, 'worktree', 'list').split('\n')).toHaveLength(1);

  // check-changeset takes the release commit on main, though the owner pushed it.
  git(root, 'pull', '--quiet', '--ff-only');
  expect(await checkChangeset(root, before)).toEqual([]);
});

test('the push carries only the release tag, even with push.followTags', async () => {
  await land(changeset('fix: first'), 'fix: first');
  git(root, 'config', 'push.followTags', 'true');
  git(root, 'tag', '--annotate', '--message', 'not for the remote', 'local-only', 'origin/main');
  await Publish.release({ root, log: quiet });
  expect(remoteRef('refs/tags/v1.0.1')).toBe(remoteRef('main'));
  expect(git(remote, 'tag')).toBe('v1.0.1');
});

test('with no changesets it commits only a changed tracker, and otherwise nothing', async () => {
  expect(await Publish.release({ root, log: quiet })).toEqual({ outcome: 'nothing' });
  expect(subject()).toBe('chore: start');

  await land({ '.clutch/issues/CL-002.md': '---\n' }, 'chore(tracker): file CL-002');
  expect(await Publish.release({ root, log: quiet })).toEqual({ outcome: 'tracker' });
  expect(subject()).toBe('chore(tracker): regenerate the tracker');
  expect(remoteFile('.clutch/TRACKER.md')).toContain('- CL-002.md');
  expect(git(remote, 'tag')).toBe('');
  expect(await ghCalls()).toEqual([]);

  expect(await Publish.release({ root, log: quiet })).toEqual({ outcome: 'nothing' });
});

test('a lost push race lands nothing and leaves no tag, and the next run releases every changeset', async () => {
  // A PR merges between the fetch and the push.
  await land(
    { ...changeset('fix: first'), 'tools/clutch.ts': racingTool(path.join(dir, 'raced')) },
    'fix: first',
  );
  const result = await Publish.release({ root, log: quiet });
  expect(result.outcome).toBe('raced');
  expect(result.outcome === 'raced' && result.message).toContain('Run the release again');
  expect(subject()).toBe('fix: second');
  expect(remoteRef('refs/tags/v1.0.1')).toBeNull();
  expect(git(root, 'tag')).toBe('');
  const calls = await ghCalls();
  expect(calls.some((call) => call.startsWith('release create'))).toBe(false);

  const again = await Publish.release({ root, log: quiet });
  expect(again).toMatchObject({ outcome: 'released', version: '1.0.1' });
  expect(remoteFile('CHANGELOG.md')).toContain('- fix: first\n- fix: second');
});

test('a failed GitHub release after the push says how to finish it', async () => {
  await land(changeset('fix: first'), 'fix: first');
  await writeFile(path.join(dir, 'gh-fails'), '');
  await expect(Publish.release({ root, log: quiet })).rejects.toThrow(
    /Pushed v1\.0\.1, but the GitHub release failed: HTTP 401\nFinish it with: gh release create v1\.0\.1 --repo acme\/shop /u,
  );
  expect(remoteRef('refs/tags/v1.0.1')).toBe(remoteRef('main'));
  // The notes stay on disk for the command that finishes the release.
  const calls = await ghCalls();
  const create = calls.find((call) => call.startsWith('release create')) ?? '';
  const notes = /--notes-file (\S+)/u.exec(create)?.[1] ?? '';
  expect(await readFile(notes, 'utf-8')).toContain('## 1.0.1');
  await rm(path.dirname(notes), { recursive: true, force: true });
});

test('a refused push that is not a race fails, and lands nothing', async () => {
  await land(changeset('fix: first'), 'fix: first');
  // A tag of the next version already exists, so the atomic push refuses both refs.
  git(seed, 'push', '--quiet', '--no-verify', 'origin', 'HEAD:refs/tags/v1.0.1');
  const before = remoteRef('main');
  await expect(Publish.release({ root, log: quiet })).rejects.toThrow('The release push failed');
  expect(remoteRef('main')).toBe(before);
  expect(git(root, 'worktree', 'list').split('\n')).toHaveLength(1);
});

test('a release that expects another commit than the branch tip lands nothing', async () => {
  await land(changeset('fix: first'), 'fix: first');
  const verified = git(remote, 'rev-parse', 'main');
  // A landing arrives after the promoter verified `verified`.
  await land(changeset('fix: unverified'), 'fix: unverified');
  const result = await Publish.release({ root, log: quiet, expect: verified });
  expect(result.outcome).toBe('raced');
  expect(subject()).toBe('fix: unverified');
  expect(remoteRef('refs/tags/v1.0.1')).toBeNull();
  const tip = git(remote, 'rev-parse', 'main');
  expect(await Publish.release({ root, log: quiet, expect: tip })).toMatchObject({
    outcome: 'released',
  });
});
