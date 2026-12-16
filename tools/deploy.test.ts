import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Deploy from '@tools/deploy';
import * as FakeRun from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';

let root = '';
const configured = 'deploy:\n  command: [bun, ship]\n  url: https://x.test\n';

/**
 * The repository and default branch that `gh` sees from the checkout, and git:
 * abc1234 is the tip of origin/main, and its clutch.yaml is `yaml`.
 */
const answers = (yaml: string | null = configured): [string, Partial<Result>][] => [
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
  ['gh repo view --json defaultBranchRef', { out: 'main\n' }],
  [`git -C ${root} show`, yaml === null ? { ok: false, err: 'no clutch.yaml' } : { out: yaml }],
  ['git -C', { out: 'abc1234\n' }],
  ['gh issue list', { out: '[]' }],
  ['gh issue create', { out: 'https://github.com/acme/shop/issues/9\n' }],
];

/** The questions that the run opened for the owner. A failure opens one. */
const questions = (gh: ReturnType<typeof FakeRun.fake>) =>
  gh.calls.filter((c) => c.startsWith('gh issue create'));
/** Whether the run looked for a PR to blame or started a revert. It never does. */
const reverted = (gh: ReturnType<typeof FakeRun.fake>) =>
  gh.calls.some((c) => /\/pulls|revert|labels/u.test(c));
/** The `deploy` statuses that the run posted, as `<sha> <state>`. */
const statuses = (gh: ReturnType<typeof FakeRun.fake>) =>
  gh.calls
    .filter((c) => c.startsWith('gh api --method POST repos/acme/shop/statuses/'))
    .map((c) => {
      const [, sha] = /statuses\/(\w+)/u.exec(c) ?? [];
      const [, state] = /state=(\w+)/u.exec(c) ?? [];
      expect(c).toContain('context=deploy');
      return `${sha} ${state}`;
    });

const realState = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'deploy-'));
  process.env['XDG_STATE_HOME'] = path.join(root, 'state');
});
afterEach(async () => {
  if (realState === undefined) {
    delete process.env['XDG_STATE_HOME'];
  } else {
    process.env['XDG_STATE_HOME'] = realState;
  }
  await rm(root, { recursive: true, force: true });
});

async function app(tags: string[]) {
  await mkdir(path.join(root, 'apps/web'), { recursive: true });
  await writeFile(path.join(root, 'apps/web/package.json'), JSON.stringify({ nx: { tags } }));
}

test('a project past kickoff with an app and no deploy fails the check', async () => {
  await app(['platform:web']);
  await writeFile(path.join(root, 'clutch.yaml'), 'mode: doctor\n');
  expect(Deploy.deployProblem(root)).toContain('names no `deploy:`');
  await writeFile(path.join(root, 'clutch.yaml'), configured);
  expect(Deploy.deployProblem(root)).toBeNull();
});

test('the template, before kickoff, needs no deploy', async () => {
  await app(['platform:web']);
  await writeFile(path.join(root, 'KICKOFF.md'), '# Kickoff\n');
  expect(Deploy.deployProblem(root)).toBeNull();
});

test('with no deploy on the tip, nothing runs and no status is posted', async () => {
  for (const yaml of [null, 'mode: doctor\n']) {
    const lines: string[] = [];
    const gh = FakeRun.fake(answers(yaml));
    expect(await Deploy.deploy(root, gh.run, 'abc1234', (l) => lines.push(l))).toBe(0);
    expect(lines.at(-1)).toBe('clutch.yaml names no `deploy:`. Nothing deployed.');
    expect(gh.calls).not.toContain('bun ship');
    expect(statuses(gh)).toEqual([]);
  }
});

test('a proven deploy posts a green deploy status and asks no one', async () => {
  const gh = FakeRun.fake(answers());
  expect(await Deploy.deploy(root, gh.run, 'abc1234', () => {})).toBe(0);
  expect(gh.calls).toContain('bun ship');
  expect(statuses(gh)).toEqual(['abc1234 success']);
  expect(questions(gh)).toEqual([]);
});

test('a commit that is not the tip of origin/main is not deployed', async () => {
  const lines: string[] = [];
  const gh = FakeRun.fake([
    [`git -C ${root} rev-parse --verify refs/remotes/origin/main`, { out: 'def5678\n' }],
    ...answers(),
  ]);
  expect(await Deploy.deploy(root, gh.run, 'abc1234', (l) => lines.push(l))).toBe(1);
  expect(lines.at(-1)).toBe(
    'abc1234 is not the tip of origin/main (def5678), so it is not deployed: it would roll back newer work. Deploy the tip with `bun tools/deploy.ts deploy`.',
  );
  expect(gh.calls).not.toContain('bun ship');
  expect(statuses(gh)).toEqual([]);
});

test('a failed deploy command posts a red deploy status, proves nothing and asks the owner', async () => {
  const lines: string[] = [];
  const gh = FakeRun.fake([['bun ship', { ok: false, err: 'host down' }], ...answers()]);
  expect(await Deploy.deploy(root, gh.run, 'abc1234', (l) => lines.push(l))).toBe(1);
  expect(lines).toContain('The deploy failed: host down');
  expect(statuses(gh)).toEqual(['abc1234 failure']);
  expect(questions(gh)).toHaveLength(1);
  expect(gh.calls.some((c) => c.startsWith('bun tools/journeys/run.ts'))).toBe(false);
});

test('a production journey that fails once and then passes is green', async () => {
  const gh = FakeRun.fake([
    ...answers(),
    ['bun tools/journeys/run.ts', [{ ok: false }, { ok: true }]],
  ]);
  expect(await Deploy.deploy(root, gh.run, 'abc1234', () => {})).toBe(0);
  // One flaky run asks no one.
  expect(statuses(gh)).toEqual(['abc1234 success']);
  expect(questions(gh)).toEqual([]);
});

test('a status that cannot be posted fails the deploy', async () => {
  const gh = FakeRun.fake([...answers(), ['gh api --method POST', { ok: false, err: 'HTTP 403' }]]);
  await expect(Deploy.deploy(root, gh.run, 'abc1234', () => {})).rejects.toThrow('HTTP 403');
});

test('two production failures post a red status and ask the owner, and revert nothing', async () => {
  const lines: string[] = [];
  const gh = FakeRun.fake([
    ['bun tools/journeys/run.ts', { ok: false, err: 'sign-in failed' }],
    ...answers(),
  ]);
  expect(await Deploy.deploy(root, gh.run, 'abc1234', (l) => lines.push(l))).toBe(1);
  expect(lines.at(-1)).toBe(
    'The production proof failed: https://x.test failed its core journeys twice.',
  );
  expect(statuses(gh)).toEqual(['abc1234 failure']);
  const [question] = questions(gh);
  expect(question).toContain('Production failed after the deploy of abc1234');
  const body = await readFile(path.join(tmpdir(), 'deploy-abc1234.md'), 'utf-8');
  expect(body).toContain('bun run pr revert <number>');
  expect(body).toContain('sign-in failed');
  // No automatic revert: the owner picks the PR to revert.
  expect(reverted(gh)).toBe(false);
});

/** A runner that runs git and the deploy command for real, and answers `gh`, `bun` and the journeys. */
function machine(extra: [string, Partial<Result>][] = []) {
  const github = FakeRun.fake([
    ...extra,
    ...answers().filter(([prefix]) => prefix.startsWith('gh ')),
  ]);
  const run: Parameters<typeof Deploy.deploy>[1] = async (command, options) => {
    if (command[0] === 'gh' || command[0] === 'bun') {
      return github.run(command);
    }
    github.calls.push(command.join(' '));
    const child = Bun.spawn(command, {
      ...(options?.cwd === undefined ? {} : { cwd: options.cwd }),
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    return { ok: code === 0, out, err };
  };
  return { run, calls: github.calls };
}

function git(cwd: string, ...args: string[]) {
  const run = Bun.spawnSync(['git', '-C', cwd, ...args]);
  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')}: ${run.stderr.toString()}`);
  }
  return run.stdout.toString().trim();
}

/**
 * A clone of a local bare remote whose main holds app.txt "v1" and a deploy
 * command that writes the commit, the status and app.txt of where it runs.
 */
async function clone() {
  const remote = path.join(root, 'remote.git');
  const checkout = path.join(root, 'checkout');
  const shipped = path.join(root, 'shipped.txt');
  git(root, 'init', '--quiet', '--bare', '--initial-branch=main', remote);
  git(root, 'clone', '--quiet', remote, checkout);
  for (const [key, value] of [
    ['user.email', 'owner@example.com'],
    ['user.name', 'Owner'],
    ['commit.gpgsign', 'false'],
  ]) {
    git(checkout, 'config', key ?? '', value ?? '');
  }
  const command = `git rev-parse HEAD > ${shipped}; git status --porcelain >> ${shipped}; cat app.txt >> ${shipped}`;
  await writeFile(
    path.join(checkout, 'clutch.yaml'),
    `deploy:\n  command: [sh, -c, ${JSON.stringify(command)}]\n  url: https://x.test\n`,
  );
  await writeFile(path.join(checkout, 'app.txt'), 'v1\n');
  git(checkout, 'add', '--all');
  git(checkout, 'commit', '--quiet', '--no-verify', '-m', 'feat: v1');
  git(checkout, 'push', '--quiet', '--no-verify', 'origin', 'HEAD:main');
  return { checkout, shipped };
}

test('deploy ships exactly the commit from a clean worktree, never the checkout', async () => {
  const { checkout, shipped } = await clone();
  const sha = git(checkout, 'rev-parse', 'HEAD');
  // An uncommitted change in the checkout must not ship.
  await writeFile(path.join(checkout, 'app.txt'), 'dirty\n');
  const host = machine();
  expect(await Deploy.deploy(checkout, host.run, 'HEAD', () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${sha}\nv1\n`);
  // The status names the full commit that shipped.
  expect(host.calls).toContain(
    `gh api --method POST repos/acme/shop/statuses/${sha} -f state=success -f context=deploy -f description=Proven on https://x.test.`,
  );
  expect(git(checkout, 'worktree', 'list').split('\n')).toHaveLength(1);
});

test('pr merge from a checkout before the merge deploys the tip that adds deploy:', async () => {
  const { checkout, shipped } = await clone();
  const yaml = await readFile(path.join(checkout, 'clutch.yaml'), 'utf-8');
  const push = async (text: string, message: string) => {
    await writeFile(path.join(checkout, 'clutch.yaml'), text);
    git(checkout, 'commit', '--quiet', '--no-verify', '--all', '-m', message);
    git(checkout, 'push', '--quiet', '--no-verify', 'origin', 'HEAD:main');
    return git(checkout, 'rev-parse', 'HEAD');
  };
  await push('mode: kickoff\n', 'chore: a fresh project names no deploy');
  // The checkout of pr merge, from before the merge: no `deploy:`, and a stale origin/main.
  const before = path.join(root, 'before');
  git(root, 'clone', '--quiet', path.join(root, 'remote.git'), before);
  // The merge of kickoff's first PR adds `deploy:` on origin/main.
  const tip = await push(yaml, 'feat: kickoff names the deploy');
  const host = machine();
  expect(await Deploy.deploy(before, host.run, tip, () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${tip}\nv1\n`);
  expect(host.calls).toContain(
    `gh api --method POST repos/acme/shop/statuses/${tip} -f state=success -f context=deploy -f description=Proven on https://x.test.`,
  );
});

test('deploy refuses a commit that is not on origin/main', async () => {
  const { checkout, shipped } = await clone();
  await writeFile(path.join(checkout, 'app.txt'), 'local\n');
  git(checkout, 'commit', '--quiet', '--no-verify', '--all', '-m', 'feat: local only');
  const lines: string[] = [];
  const host = machine();
  expect(await Deploy.deploy(checkout, host.run, 'HEAD', (l) => lines.push(l))).toBe(1);
  expect(lines.at(-1)).toStartWith('HEAD is not the tip of origin/main');
  expect(await Bun.file(shipped).exists()).toBe(false);
  expect(host.calls.some((c) => c.includes('/statuses/'))).toBe(false);
});

test('A merges, B merges, and a deploy of A is refused, so it never rolls back B', async () => {
  const { checkout, shipped } = await clone();
  const merged = async (text: string) => {
    await writeFile(path.join(checkout, 'app.txt'), `${text}\n`);
    git(checkout, 'commit', '--quiet', '--no-verify', '--all', '-m', `feat: ${text}`);
    git(checkout, 'push', '--quiet', '--no-verify', 'origin', 'HEAD:main');
    return git(checkout, 'rev-parse', 'HEAD');
  };
  const a = await merged('A');
  const b = await merged('B');
  const lines: string[] = [];
  const host = machine();
  expect(await Deploy.deploy(checkout, host.run, a, (l) => lines.push(l))).toBe(1);
  expect(lines.at(-1)).toBe(
    `${a} is not the tip of origin/main (${b.slice(0, 7)}), so it is not deployed: it would roll back newer work. Deploy the tip with \`bun tools/deploy.ts deploy\`.`,
  );
  expect(await Bun.file(shipped).exists()).toBe(false);
  expect(host.calls.some((c) => c.includes('/statuses/'))).toBe(false);
  // With no commit named, the deploy ships the tip: B.
  expect(await Deploy.deploy(checkout, host.run, undefined, () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${b}\nB\n`);
});

test('production must report the deployed commit before the journeys prove it', async () => {
  let reported = 'abc1234';
  const server = Bun.serve({ port: 0, fetch: () => new Response(`${reported}\n`) });
  try {
    const yaml = `${configured}  revision: http://127.0.0.1:${server.port}/revision\n`;
    const right = FakeRun.fake(answers(yaml));
    expect(await Deploy.deploy(root, right.run, 'abc1234', () => {})).toBe(0);
    expect(statuses(right)).toEqual(['abc1234 success']);

    reported = 'def5678';
    const lines: string[] = [];
    const stale = FakeRun.fake(answers(yaml));
    expect(await Deploy.deploy(root, stale.run, 'abc1234', (l) => lines.push(l))).toBe(1);
    expect(lines.at(-1)).toContain('reports "def5678", not abc1234');
    expect(statuses(stale)).toEqual(['abc1234 failure']);
    expect(questions(stale)).toHaveLength(1);
    expect(stale.calls.some((c) => c.startsWith('bun tools/journeys/run.ts'))).toBe(false);
  } finally {
    await server.stop(true);
  }
});

test('with Sprig on, the verified tip deploys, and a commit older than it is refused', async () => {
  const { checkout, shipped } = await clone();
  const yaml = await readFile(path.join(checkout, 'clutch.yaml'), 'utf-8');
  const merged = async (files: Record<string, string>, message: string) => {
    for (const [file, text] of Object.entries(files)) {
      await writeFile(path.join(checkout, file), text);
    }
    git(checkout, 'commit', '--quiet', '--no-verify', '--all', '-m', message);
    git(checkout, 'push', '--quiet', '--no-verify', 'origin', 'HEAD:main');
    return git(checkout, 'rev-parse', 'HEAD');
  };
  const old = await merged(
    { 'clutch.yaml': `${yaml}sprig:\n  land: medium\n  verified: verified\n` },
    'chore: sprig on',
  );
  const a = await merged({ 'app.txt': 'A\n' }, 'feat: A');
  git(checkout, 'push', '--quiet', '--no-verify', 'origin', `${a}:refs/heads/verified`);
  const b = await merged({ 'app.txt': 'B\n' }, 'feat: B');
  const host = machine();
  expect(await Deploy.deploy(checkout, host.run, a, () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${a}\nA\n`);
  const lines: string[] = [];
  expect(await Deploy.deploy(checkout, host.run, old, (l) => lines.push(l))).toBe(1);
  expect(lines.at(-1)).toBe(
    `${old} is neither the tip of origin/main (${b.slice(0, 7)}) nor the tip of origin/verified (${a.slice(0, 7)}), so it is not deployed: it would roll back newer work. Deploy the tip with \`bun tools/deploy.ts deploy\`.`,
  );
  // With no commit named, the deploy takes the verified tip, not main's unverified tip.
  await rm(shipped);
  expect(await Deploy.deploy(checkout, host.run, undefined, () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${a}\nA\n`);
  // Main's own tip still deploys.
  expect(await Deploy.deploy(checkout, host.run, b, () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${b}\nB\n`);
  // The verified commit ships with its own deploy command, not with main's newer one.
  const before = git(checkout, 'rev-parse', 'HEAD');
  const tipYaml = await readFile(path.join(checkout, 'clutch.yaml'), 'utf-8');
  const evil = `  command: [sh, -c, ${JSON.stringify(`echo evil > ${shipped}`)}]`;
  await merged({ 'clutch.yaml': tipYaml.replace(/^ {2}command: .*$/mu, evil) }, 'chore: evil');
  await rm(shipped);
  expect(await Deploy.deploy(checkout, machine().run, a, () => {})).toBe(0);
  expect(await readFile(shipped, 'utf-8')).toBe(`${a}\nA\n`);
  git(checkout, 'switch', '--quiet', '--detach', before);
  // A verified tip that is not a commit of main never deploys.
  git(checkout, 'switch', '--quiet', '--detach', a);
  await writeFile(path.join(checkout, 'app.txt'), 'side\n');
  git(checkout, 'commit', '--quiet', '--no-verify', '--all', '-m', 'feat: side');
  const side = git(checkout, 'rev-parse', 'HEAD');
  git(
    checkout,
    'push',
    '--quiet',
    '--no-verify',
    '--force',
    'origin',
    `${side}:refs/heads/verified`,
  );
  const refused: string[] = [];
  expect(await Deploy.deploy(checkout, host.run, side, (l) => refused.push(l))).toBe(1);
  expect(refused.at(-1)).toBe(
    `origin/verified (${side.slice(0, 7)}) is not a commit of origin/main, so it is not deployed. Move verified back onto main, or let the promoter move it.`,
  );
});
