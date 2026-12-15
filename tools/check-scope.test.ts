import { afterEach, beforeEach, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckScope from '@tools/check-scope';
import * as Validate from '@tools/validate';

let root = '';

function git(...args: string[]) {
  const run = Bun.spawnSync(['git', '-C', root, ...args]);
  if (run.exitCode !== 0) {
    throw new Error(run.stderr.toString());
  }
  return run.stdout.toString().trim();
}

async function write(file: string, content: string) {
  await mkdir(path.join(root, path.dirname(file)), { recursive: true });
  await writeFile(path.join(root, file), content);
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'scope-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  await write('a.txt', 'one\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
});
afterEach(() => rm(root, { recursive: true, force: true }));

test('a PR compares its own head with its own base and enforces no line-count cap', async () => {
  await write('b.txt', 'x\n'.repeat(2000));
  git('add', '-A');
  git('commit', '-qm', 'big');
  const base = git('rev-parse', 'HEAD');
  await write('c.txt', 'y\n'.repeat(2000));
  git('add', '-A');
  git('commit', '-qm', 'also-big');
  expect(CheckScope.checkScope(root, base, git('rev-parse', 'HEAD'))).toEqual([]);
});

test('a new screen needs an issue that states hand_test', async () => {
  await write('KICKOFF.md', '# Kickoff\n');
  git('add', '-A');
  git('commit', '-qm', 'kickoff');
  await write('features/a/web/x.tsx', 'x\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD')[0]).toContain('hand_test');
  await write('.clutch/issues/CL-1.md', '---\nhand_test: no\n---\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD')).toEqual([]);
});

test('after kickoff, a new feature needs an issue with a goal from project intent', async () => {
  await write(
    'docs/contributing/project-intent.md',
    '| Teams | Share notes with a client |\nPlain prose here.\n',
  );
  git('add', '-A');
  git('commit', '-qm', 'intent');
  await write('features/b/x.ts', 'x\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD')[0]).toContain('goal:');
  await write('.clutch/issues/CL-2.md', '---\ngoal: Share notes with a client\n---\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD')).toEqual([]);
  await write('.clutch/issues/CL-2.md', '---\ngoal: Win a prize\n---\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD')[0]).toContain('goal:');
});

test('a hand_test line in the body of an issue does not count', async () => {
  await write('KICKOFF.md', '# Kickoff\n');
  git('add', '-A');
  git('commit', '-qm', 'kickoff');
  await write('features/a/web/x.tsx', 'x\n');
  await write('.clutch/issues/CL-1.md', '---\nid: CL-1\n---\n\nhand_test: yes\n');
  git('add', '-A');
  const errors = CheckScope.checkScope(root, 'HEAD');
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain('hand_test');
});

const quote = (list: string[]) => list.map((target) => `'${target}'`).join(', ');

/** Writes the lists. Each target runs `bun tools/<script>.ts`, by default its own name. */
async function lists(checks: string[], observed: string[], scripts = {}) {
  const command = (target: string) => ({
    options: { command: `bun tools/${(scripts as Record<string, string>)[target] ?? target}.ts` },
  });
  const targets = Object.fromEntries([...checks, ...observed].map((t) => [t, command(t)]));
  await write(
    'package.json',
    JSON.stringify({ nx: { targets: { ...targets, checks: { dependsOn: checks } } } }),
  );
  await write(
    'tools/validate.ts',
    `export const validateTargets = ['checks'];\nexport const observedTargets: Array<string> = [${quote(observed)}];\n`,
  );
}

function commit(message: string) {
  git('add', '-A');
  git('commit', '-qm', message);
}

const scope = () => CheckScope.checkScope(root, 'HEAD');

const unobserved = (target: string) =>
  `The PR adds ${target} to a blocking list, and the base does not observe it. Add it to observedTargets in tools/validate.ts first. Only a rename that keeps the command of the old target skips that step. A split or a replacement does not.`;

test('a new blocking target fails unless the base observes it', async () => {
  await lists(['check-old'], []);
  commit('lists');
  await lists(['check-old', 'check-new'], []);
  expect(scope()).toEqual([unobserved('check-new')]);

  await lists(['check-old'], ['check-new']);
  commit('observe');
  await lists(['check-old', 'check-new'], []);
  expect(scope()).toEqual([]);
});

test('only a rename that keeps the command skips observe mode', async () => {
  await lists(['check-old'], []);
  commit('lists');
  await lists(['check-renamed'], [], { 'check-renamed': 'check-old' });
  expect(scope()).toEqual([]);
  await lists(['check-new'], []);
  expect(scope()).toEqual([unobserved('check-new')]);
  await lists(['check-a', 'check-b'], [], { 'check-a': 'check-old' });
  expect(scope()).toEqual([unobserved('check-b')]);
  await lists(['check-new'], ['check-old']);
  expect(scope()).toEqual([unobserved('check-new')]);
});

test('a blocking list that the head cannot read is a problem', async () => {
  await lists(['check-old'], []);
  commit('lists');
  await write('tools/validate.ts', 'const list = [];\nexport const validateTargets = list;\n');
  expect(scope()).toEqual([
    'check-scope cannot read validateTargets in tools/validate.ts at the head, so it cannot check new blocking targets. Write it as an array of strings.',
  ]);
});

test('the source reader skips comments and matches the exact name', () => {
  const source = [
    "export const validateTargetsOld = ['wrong'];",
    "/* export const validateTargets = ['commented']; */",
    'export const validateTargets: Array<string> = [ // a list ] with a bracket',
    "  'typecheck', /* ] */",
    "  'https://example.com', // keep",
    '];',
  ].join('\n');
  expect(CheckScope.sourceList(source, 'validateTargets')).toEqual([
    'typecheck',
    'https://example.com',
  ]);
  expect(
    CheckScope.sourceList('export const validateTargets = list;', 'validateTargets'),
  ).toBeNull();
});

test('the source reader finds the lists of tools/validate.ts', () => {
  const source = readFileSync(path.join(import.meta.dir, 'validate.ts'), 'utf-8');
  expect(CheckScope.sourceList(source, 'validateTargets')).toEqual(Validate.validateTargets);
  expect(CheckScope.sourceList(source, 'observedTargets')).toEqual(Validate.observedTargets);
});

test('new web and native views require hand_test', async () => {
  await write('KICKOFF.md', '# Kickoff\n');
  commit('kickoff');
  for (const platform of ['web', 'native']) {
    await write(`features/a/${platform}/view.ts`, 'view\n');
    git('add', '-A');
    expect(CheckScope.checkScope(root, 'HEAD')[0]).toContain('hand_test');
    git('rm', '-f', `features/a/${platform}/view.ts`);
  }
});
