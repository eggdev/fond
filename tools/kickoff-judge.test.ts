import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as AutoMerge from '@tools/github/auto-merge';
import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import type { Run } from '@tools/github/stack';
import * as KickoffStrip from '@tools/kickoff-strip';
import { parseDocument } from 'yaml';

/**
 * Kickoff's first pull request carries the strip, which deletes Clutch's
 * `.gitleaksignore` and drops its owner's login from clutch.yaml. Both are a
 * one-way door anywhere else. The real judge, with the real `clutch risk`,
 * must merge the strip on the template's starter and hold every other change
 * to a credential or to the owner.
 */
const repoRoot = path.resolve(import.meta.dir, '..');
const real = (file: string) => readFile(path.join(repoRoot, file), 'utf-8');

/** The template's clutch.yaml names its owner. A project's may not, after its own strip, so the fixture names one. */
const withOwner = (text: string) => {
  const doc = parseDocument(text);
  if (!doc.hasIn(['automerge', 'owner'])) {
    doc.setIn(['automerge', 'owner'], 'template-owner');
  }
  return doc.toString();
};

/** The files of a fresh template copy that the strip and the risk rules read. */
const starterFiles = async () => ({
  'KICKOFF.md': '# Kickoff\n',
  'clutch.files.yaml': await real('clutch.files.yaml'),
  'clutch.yaml': await withOwner(await real('clutch.yaml')),
  '.clutch/risk.yaml': await real('.clutch/risk.yaml'),
  'tools/guardrail-files.json': await real('tools/guardrail-files.json'),
  '.gitleaksignore': 'abc123:docs/example.md:generic-api-key:1\n',
  '.gitleaks.toml': 'title = "gitleaks"\n',
  'CHANGELOG.md': '# Changelog\n',
  'src/app.ts': 'export const app = 1;\n',
});

let dir = '';
let work = '';
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'kickoff-judge-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]) {
  const run = Bun.spawnSync(
    ['git', '-c', 'user.name=Owner', '-c', 'user.email=owner@example.com', ...args],
    { cwd, stdout: 'pipe', stderr: 'pipe' },
  );
  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')}: ${run.stderr.toString()}`);
  }
  return run.stdout.toString().trim();
}

async function write(root: string, files: Record<string, string>) {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.join(root, path.dirname(file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
}

/**
 * A project made with `gh repo create --template`: one root commit on the
 * `main` of a local bare origin, and a full clone of it on a `kickoff` branch.
 * `later` adds a second commit to main first, so main is no longer the starter.
 */
async function project(files: Record<string, string>, later = false) {
  const origin = path.join(dir, 'example/shop.git');
  const seed = path.join(dir, 'seed');
  work = path.join(dir, 'shop');
  git(dir, 'init', '--quiet', '--bare', '--initial-branch=main', origin);
  await write(seed, files);
  git(seed, 'init', '--quiet', '--initial-branch=main');
  git(seed, 'add', '--all');
  git(seed, 'commit', '--quiet', '--no-verify', '--message', 'Initial commit');
  if (later) {
    await write(seed, { 'README.md': '# Shop\n' });
    git(seed, 'add', '--all');
    git(seed, 'commit', '--quiet', '--no-verify', '--message', 'docs: a readme');
  }
  git(seed, 'push', '--quiet', '--no-verify', origin, 'main');
  git(dir, 'clone', '--quiet', origin, work);
  git(work, 'switch', '--quiet', '--create', 'kickoff');
}

function commit(message: string) {
  git(work, 'add', '--all');
  git(work, 'commit', '--quiet', '--no-verify', '--message', message);
  return git(work, 'rev-parse', 'HEAD');
}

/**
 * The real judge at the step medium, mode on, for the head `sha` of `work`.
 * git and `clutch risk` run for real in `work`; GitHub answers a green PR.
 */
async function judged(sha: string) {
  const changed = git(work, 'diff', '--name-only', '--no-renames', 'origin/main...HEAD')
    .split('\n')
    .map((filename) => JSON.stringify({ filename }))
    .join('\n');
  const github = AutoMergeFake.fake([
    [
      'gh pr view',
      {
        out: JSON.stringify(
          AutoMergeFake.facts({}, { headRefOid: sha, headRefName: 'clutch/cl-1000-catalog' }).pr,
        ),
      },
    ],
    ['gh api --paginate repos/eggdev/clutch/pulls/7/files', { out: changed }],
  ]);
  const run: Run = async (command) => {
    const [program, script] = command;
    const isRisk = program === 'bun' && script === 'tools/clutch.ts';
    if (program !== 'git' && !isRisk) {
      return github.run(command);
    }
    github.calls.push(command.join(' '));
    const line = isRisk
      ? [process.execPath, path.join(repoRoot, 'tools/clutch.ts'), ...command.slice(2)]
      : command;
    const child = Bun.spawn(line, { cwd: work, stdout: 'pipe', stderr: 'pipe' });
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    return { ok: code === 0, out, err };
  };
  const lines: string[] = [];
  const merged = await AutoMerge.judge(
    run,
    { pr: '7', head: sha },
    { mode: 'on', step: 'medium' },
    (l) => lines.push(l),
  );
  expect(merged).toBe(AutoMergeFake.merges(github.calls).length > 0);
  return { merged, verdict: lines.join('\n') };
}

const heldAt = (verdict: string) => expect(verdict).toContain('The risk tier is one-way-door');

test('the strip on the starter merges: its own removals hold nothing', async () => {
  await project(await starterFiles());
  const result = await KickoffStrip.strip(work, 'shop');
  expect(result.removed).toContain('.gitleaksignore');
  expect(result.emptied).toContain('clutch.yaml automerge.owner');
  const sha = commit('chore: strip Clutch records');
  expect(await judged(sha)).toEqual({ merged: true, verdict: expect.stringContaining('Merged.') });
});

test('a .gitleaksignore that the strip deletes and the PR writes back is held', async () => {
  await project(await starterFiles());
  await KickoffStrip.strip(work, 'shop');
  await write(work, { '.gitleaksignore': 'def456:src/app.ts:generic-api-key:1\n' });
  const { merged, verdict } = await judged(commit('chore: strip, and keep an ignore'));
  expect(merged).toBe(false);
  heldAt(verdict);
});

test('a .gitleaksignore that a starter without one gets is held', async () => {
  const { '.gitleaksignore': _ignore, ...files } = await starterFiles();
  await project(files);
  await KickoffStrip.strip(work, 'shop');
  await write(work, { '.gitleaksignore': 'def456:src/app.ts:generic-api-key:1\n' });
  const { merged, verdict } = await judged(commit('chore: strip, and add an ignore'));
  expect(merged).toBe(false);
  heldAt(verdict);
});

test('a credential path that the strip does not remove is held, even on the starter', async () => {
  await project(await starterFiles());
  await KickoffStrip.strip(work, 'shop');
  await rm(path.join(work, '.gitleaks.toml'));
  const { merged, verdict } = await judged(commit('chore: strip, and drop the scanner'));
  expect(merged).toBe(false);
  heldAt(verdict);
});

test('a new owner login in clutch.yaml is held, though the strip drops the old one', async () => {
  await project(await starterFiles());
  await KickoffStrip.strip(work, 'shop');
  const file = path.join(work, 'clutch.yaml');
  const yaml = await readFile(file, 'utf-8');
  await writeFile(file, yaml.replace(/^(\s+step: medium\n)/mu, '$1  owner: someone\n'));
  const { merged, verdict } = await judged(commit('chore: strip, and name an owner'));
  expect(merged).toBe(false);
  heldAt(verdict);
});

test('the same strip on a base past the starter is held', async () => {
  await project(await starterFiles(), true);
  await KickoffStrip.strip(work, 'shop');
  const { merged, verdict } = await judged(commit('chore: strip Clutch records'));
  expect(merged).toBe(false);
  heldAt(verdict);
});
