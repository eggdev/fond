import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const { feedback, rate, report } = await import(new URL('trial.mjs', import.meta.url));
const { digest, record, verify } = await import(new URL('evaluate.mjs', import.meta.url));

function fixture(t) {
  const run = mkdtempSync(path.join(tmpdir(), 'trial-test-'));
  t.after(() => rmSync(run, { recursive: true, force: true }));
  mkdirSync(path.join(run, 'base'));
  mkdirSync(path.join(run, 'private'));
  const files = {};
  for (const file of ['brief.md', 'spec.json', 'extension.md', 'journey.mjs']) {
    const target = path.join(run, 'private', file);
    writeFileSync(target, file);
    files[file] = digest(target);
  }
  writeFileSync(path.join(run, 'brief.md'), 'brief.md');
  record(path.join(run, 'manifest.json'), { files });
  const html = path.join(run, 'base/review.html');
  writeFileSync(html, 'first attempt');
  record(path.join(run, 'base/result.json'), { files, passed: true, artifact: digest(html) });
  return run;
}
test('human judgments stay separate from a passing technical check and cannot be overwritten', (t) => {
  const run = fixture(t);
  assert.equal(report([run])[0].owner, 'unrated');
  assert.throws(() => rate(run, 'base', 'ship', '0', '1', 'test'), /Provide/u);
  assert.throws(() => rate(run, '../', 'ship', '4', '4', 'test'), /Expected/u);
  rate(run, 'base', 'reject', '2', '3', 'Too much chrome');
  assert.throws(() => rate(run, 'base', 'ship', '5', '5', 'test'), /EEXIST/u);
  const [result] = report([run]);
  assert.equal(result.passed, true);
  assert.equal(result.owner.verdict, 'reject');
  assert.equal(result.owner.feedback, 'Too much chrome');
});
test('detects changes to evidence or private cases', (t) => {
  const run = fixture(t);
  verify(run);
  writeFileSync(path.join(run, 'private/journey.mjs'), 'replacement');
  assert.throws(() => verify(run), /Suite changed/u);
  writeFileSync(path.join(run, 'base/review.html'), 'replacement');
  assert.throws(() => rate(run, 'base', 'ship', '5', '5', 'test'), /artifact changed/u);
});

test('scoped scores preserve the exact words without supplying a whole-app rating', (t) => {
  const run = fixture(t);
  const words = '  Search feels dated.\nTry a tab.  ';
  execFileSync(process.execPath, [
    path.join(import.meta.dirname, 'trial.mjs'),
    'feedback',
    run,
    'base',
    'mobile',
    '2.5',
    words,
  ]);
  const [first] = report([run]);
  assert.equal(first.owner, 'unrated');
  const [mobile] = first.scopedFeedback;
  assert.equal(mobile.feedback, words);
  assert.equal(mobile.artifact, digest(path.join(run, 'base/review.html')));
  assert.equal(mobile.scope, 'mobile');
  assert.equal(mobile.score, 2.5);
  assert.ok(!('verdict' in mobile || 'look' in mobile || 'feel' in mobile));
  rate(run, 'base', 'revise', '4', '3', 'Needs work');
  feedback(run, 'base', 'desktop-list', '4', 'Add row menus');
  assert.throws(() => feedback(run, 'base', 'mobile', '5', 'Again'), /EEXIST/u);
  const [updated] = report([run]);
  assert.equal(updated.owner.verdict, 'revise');
  assert.equal(updated.owner.feedback, 'Needs work');
  assert.equal(updated.scopedFeedback.length, 2);
  assert.equal(updated.scopedFeedback[0].score, 4);
  assert.deepEqual(updated.scopedFeedback[1], mobile);
});

test('invalid scopes, scores, missing feedback and changed artifacts are rejected', (t) => {
  const run = fixture(t);
  for (const scope of ['', '../owner', 'upper/dir', 'desktop list', 'a--b']) {
    assert.throws(() => feedback(run, 'base', scope, '4', 'Good'), /Provide/u);
  }
  for (const score of ['0.5', '5.5', '2.75', '-1', '3/5', '1e0', '']) {
    assert.throws(() => feedback(run, 'base', 'mobile', score, 'Good'), /Provide/u);
  }
  assert.throws(() => feedback(run, 'base', 'mobile', '5', '  '), /Provide/u);
  writeFileSync(path.join(run, 'base/review.html'), 'changed');
  assert.throws(() => feedback(run, 'base', 'mobile', '1', 'Weak'), /artifact changed/u);
  assert.deepEqual(report([run])[0].scopedFeedback, []);
});
