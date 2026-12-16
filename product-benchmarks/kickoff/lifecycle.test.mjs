import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const { record, digest, json } = await import(new URL('evaluate.mjs', import.meta.url));
test('evaluates clean commits, protects evidence and replays the base journey after a new feature', (t) => {
  const run = mkdtempSync(path.join(tmpdir(), 'kickoff-life-'));
  t.after(() => rmSync(run, { recursive: true, force: true }));
  const project = path.join(run, 'project');
  mkdirSync(project);
  const cli = (...args) =>
    execFileSync(
      process.execPath,
      [path.join(import.meta.dirname, 'trial.mjs'), args[0], run, ...args.slice(1)],
      { stdio: 'pipe' },
    );
  const git = (...args) => execFileSync('git', args, { cwd: project, encoding: 'utf-8' }).trim();
  const commit = () => {
    git('add', '-A');
    git(
      '-c',
      'user.email=test@example.invalid',
      '-c',
      'user.name=Test',
      'commit',
      '--no-gpg-sign',
      '-qm',
      'snapshot',
    );
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'kickoff');
  writeFileSync(path.join(project, 'KICKOFF.md'), 'pending');
  const snapshot = commit();
  const privateDir = path.join(run, 'private');
  mkdirSync(privateDir);
  const files = {};
  for (const [file, contents] of Object.entries({
    'brief.md': 'start',
    'extension.md': 'extend',
    'spec.json': JSON.stringify({
      levels: [1],
      requestsPerUser: 1,
      paths: ['/data'],
      timeoutMs: 1000,
      maxP95Ms: 1000,
      maxReadyMs: 10_000,
      maxSearchMs: 10_000,
      samples: 1,
    }),
    'journey.mjs': `export async function latency(page,url){await page.goto(url);await page.getByText('Hello').waitFor();return {readyMs:10,searchMs:5}}
 export async function journey({page,origin,extension,capture}){await page.goto(origin);await page.getByText('Hello').waitFor();if(extension)await page.getByText('Added').waitFor();await capture('home')}`,
  })) {
    const target = path.join(privateDir, file);
    writeFileSync(target, contents);
    files[file] = digest(target);
  }
  writeFileSync(path.join(run, 'brief.md'), 'start');
  record(path.join(run, 'manifest.json'), { files, snapshot });
  assert.throws(() => cli('reveal'), /base/u);
  rmSync(path.join(project, 'KICKOFF.md'));
  record(path.join(project, 'package.json'), {
    name: 'fixture',
    scripts: { 'build:trial': 'cp page.html review.html', 'start:trial': 'bun server.js' },
  });
  writeFileSync(
    path.join(project, 'server.js'),
    `Bun.serve({hostname:'127.0.0.1',port:Number(process.env.PORT),fetch(req){return req.url.endsWith('/data')?Response.json({userId:req.headers.get('x-user-id')}):new Response(Bun.file('review.html'))}})`,
  );
  writeFileSync(path.join(project, 'DESIGN-NOTES.md'), 'hello');
  writeFileSync(path.join(project, 'page.html'), '<p>Hello</p>');
  const first = commit();
  cli('evaluate', 'base');
  assert.ok(existsSync(path.join(run, 'base/phone-home.png')));
  assert.throws(() => cli('evaluate', 'base'), /EEXIST/u);
  cli('reveal');
  assert.throws(() => cli('evaluate', 'extension'), /Commit the attempt/u);
  writeFileSync(path.join(project, 'page.html'), '<p>Hello</p><p>Added</p>');
  commit();
  cli('evaluate', 'extension');
  const result = json(path.join(run, 'extension/result.json'));
  assert.equal(result.previous, first);
  assert.equal(result.passed, true);
  assert.notEqual(result.artifact, json(path.join(run, 'base/result.json')).artifact);
});
