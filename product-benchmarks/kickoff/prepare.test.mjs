import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

// The scratch repository owns its index and has no history from the caller.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_') && key !== 'CHECK_BASE'),
);

function prepare(revision, run, suite) {
  execFileSync(
    process.execPath,
    [path.join(import.meta.dirname, 'prepare.mjs'), revision, run, suite],
    { stdio: 'pipe' },
  );
  return JSON.parse(readFileSync(path.join(run, 'manifest.json'), 'utf-8'));
}

function fixture(t) {
  const base = mkdtempSync(path.join(tmpdir(), 'kickoff-test-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const suite = path.join(base, 'suite');
  const run = path.join(base, 'run');
  mkdirSync(path.join(suite, 'nested'), { recursive: true });
  writeFileSync(path.join(suite, 'project.txt'), 'sample-app\n');
  writeFileSync(path.join(suite, 'brief.md'), 'Build the first feature.');
  writeFileSync(path.join(suite, 'nested', 'key.md'), 'Private evidence');
  return { base, suite, run };
}

test('rejects reuse, nested runs, unsafe suite inputs and missing revisions', (t) => {
  const { base, suite, run } = fixture(t);
  const alias = path.join(base, 'checkout');
  symlinkSync(process.cwd(), alias);
  assert.throws(() => prepare('HEAD', path.join(alias, 'attempt'), suite), /outside/u);
  assert.throws(() => prepare('HEAD', path.join(suite, 'attempt'), suite), /outside/u);
  assert.throws(() => prepare('HEAD', base, suite), /EEXIST/u);
  assert.throws(() => prepare('HEAD', run, 'apps'), /in-repository/u);
  assert.throws(() => prepare('--help', run, suite), /rev-parse/u);
  writeFileSync(path.join(suite, 'project.txt'), '../other');
  assert.throws(() => prepare('HEAD', run, suite), /project.txt/u);
  writeFileSync(path.join(suite, 'project.txt'), 'valid');
  writeFileSync(path.join(suite, 'brief.md'), ' ');
  assert.throws(() => prepare('HEAD', run, suite), /brief.md/u);
  symlinkSync(path.join(suite, 'project.txt'), path.join(suite, 'leak'));
  assert.throws(() => prepare('HEAD', run, suite), /regular files/u);
  assert.ok(!existsSync(run));
});

test('creates a stripped kickoff with only one local commit and a frozen external suite', (t) => {
  const { suite, run } = fixture(t);
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).trim();
  const result = prepare(revision, run, suite);
  const root = path.join(run, 'project');
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf-8' }).trim();
  assert.equal(result.project, 'sample-app');
  assert.equal(result.revision, revision);
  assert.equal(
    result.files['nested/key.md'],
    createHash('sha256').update('Private evidence').digest('hex'),
  );
  assert.equal(statSync(path.join(run, 'manifest.json')).mode & 0o222, 0);
  writeFileSync(path.join(suite, 'nested', 'key.md'), 'Later changes');
  assert.equal(
    readFileSync(path.join(run, 'private', 'nested', 'key.md'), 'utf-8'),
    'Private evidence',
  );
  assert.equal(readFileSync(path.join(run, 'brief.md'), 'utf-8'), 'Build the first feature.');
  assert.equal(git('rev-list', '--all'), result.snapshot);
  assert.equal(git('branch', '--show-current'), 'kickoff');
  assert.equal(git('remote', 'get-url', '--push', 'origin'), 'file:///dev/null/sample-app');
  assert.equal(git('rev-parse', 'origin/main'), result.snapshot);
  assert.equal(git('status', '--porcelain'), '');
  assert.match(readFileSync(path.join(root, 'clutch.yaml'), 'utf-8'), /^project: sample-app$/mu);
  assert.ok(existsSync(path.join(root, 'KICKOFF.md')));
  assert.ok(existsSync(path.join(root, 'node_modules')));
  execFileSync('bun', [path.join(root, 'tools/check-docs-file-refs.ts')], {
    cwd: root,
    env,
    stdio: 'pipe',
  });
  for (const file of ['factory/benchmarks', 'product-benchmarks', 'nested/key.md', 'brief.md']) {
    assert.ok(!existsSync(path.join(root, file)), file);
  }
  execFileSync('bun', [path.join(root, 'tools/kickoff-remove-example.ts')], {
    cwd: root,
    env,
    stdio: 'pipe',
  });
  assert.ok(!existsSync(path.join(root, 'features/notes')));
  assert.ok(!existsSync(path.join(root, 'packages/notes')));
});
