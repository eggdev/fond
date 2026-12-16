import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

// Git hooks can pass the calling checkout's index and work tree to child processes.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_') && key !== 'CHECK_BASE'),
);
const run = (cwd, command, ...args) =>
  execFileSync(command, args, { cwd, encoding: 'utf-8', env }).trim();

function freezeSuite(suite) {
  const files = new Map();
  for (const entry of readdirSync(suite, { recursive: true, withFileTypes: true })) {
    if (entry.name === '.git') {
      throw new Error('Select a suite directory without Git history.');
    }
    if (entry.isDirectory()) {
      continue;
    }
    const file = path.join(entry.parentPath, entry.name);
    if (!entry.isFile()) {
      throw new Error(`Only regular files belong in a suite: ${file}`);
    }
    files.set(path.relative(suite, file), readFileSync(file));
  }
  const project = files.get('project.txt')?.toString().trim() ?? '';
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/u.test(project)) {
    throw new Error('Use a lowercase project name in project.txt, such as sample-app.');
  }
  if (!files.get('brief.md')?.toString().trim()) {
    throw new Error('Provide a nonempty brief.md.');
  }
  return { project, files };
}

export function prepare(ref, destination, suitePath) {
  const repo = realpathSync(run(process.cwd(), 'git', 'rev-parse', '--show-toplevel'));
  const suite = realpathSync(suitePath);
  if (
    suite.startsWith(repo + path.sep) &&
    !['factory/benchmarks/', 'product-benchmarks/'].some((prefix) =>
      suite.startsWith(path.join(repo, prefix)),
    )
  ) {
    throw new Error('Keep in-repository suites under factory/benchmarks/ or product-benchmarks/.');
  }
  const dir = path.join(realpathSync(path.dirname(destination)), path.basename(destination));
  for (const root of [repo, suite]) {
    if (dir === root || dir.startsWith(root + path.sep)) {
      throw new Error('Choose a new run directory outside the template and suite.');
    }
  }
  const revision = run(repo, 'git', 'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`);
  const { project, files } = freezeSuite(suite);
  mkdirSync(dir, { mode: 0o700 });
  const privateDir = path.join(dir, 'private');
  const hashes = new Map();
  for (const [name, bytes] of files) {
    const target = path.join(privateDir, name);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, bytes, { flag: 'wx', mode: 0o444 });
    hashes.set(name, createHash('sha256').update(bytes).digest('hex'));
  }
  copyFileSync(path.join(privateDir, 'brief.md'), path.join(dir, 'brief.md'));
  const root = path.join(dir, 'project');
  mkdirSync(root);
  const archive = path.join(dir, 'source.tar');
  run(
    repo,
    'git',
    'archive',
    '-o',
    archive,
    revision,
    '--',
    '.',
    ':!product-benchmarks/',
    ':!factory/benchmarks/',
  );
  run(root, 'tar', '-xf', archive);
  unlinkSync(archive);
  if (!existsSync(path.join(root, 'KICKOFF.md'))) {
    throw new Error('Expected a Clutch template.');
  }
  const git = (...args) => run(root, 'git', ...args);
  git('init', '-q', '-b', 'kickoff');
  git('remote', 'add', 'origin', `file:///dev/null/${project}`);
  const bun = run(root, 'bun', '--version');
  run(root, 'bun', 'install', '--frozen-lockfile');
  run(root, 'bun', 'tools/kickoff-strip.ts');
  git('add', '-A');
  git(
    '-c',
    'core.hooksPath=/dev/null',
    '-c',
    'user.name=Kickoff',
    '-c',
    'user.email=kickoff@example.invalid',
    'commit',
    '--no-gpg-sign',
    '-qm',
    'chore: prepare fresh kickoff',
  );
  const snapshot = git('rev-parse', 'HEAD');
  // Kickoff checks the starter against origin/main. Keep that ref local and the remote inert.
  git('update-ref', 'refs/remotes/origin/main', snapshot);
  const manifest = {
    revision,
    project,
    snapshot,
    files: Object.fromEntries(hashes),
    node: process.version,
    bun,
  };
  writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, {
    flag: 'wx',
    mode: 0o444,
  });
  return manifest;
}

if (import.meta.main) {
  if (process.argv.length !== 5) {
    throw new Error('Usage: prepare.mjs <revision> <new-run-dir> <suite-dir>');
  }
  prepare(...process.argv.slice(2));
  console.log(
    `Prepared ${process.argv[3]}/project. Give the builder only the project and brief.md.`,
  );
}
