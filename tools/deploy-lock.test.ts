import { afterEach, beforeEach, expect, test } from 'bun:test';
import { chmod, mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Deploy from '@tools/deploy';
import * as DeployLock from '@tools/deploy-lock';
import * as FakeRun from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';

let root = '';
const configured = 'deploy:\n  command: [bun, ship]\n  url: https://x.test\n';

/** acme/shop on GitHub, and abc1234 on its origin/main, whose clutch.yaml names the deploy. */
const repo = (): [string, Partial<Result>][] => [
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
  ['gh repo view --json defaultBranchRef', { out: 'main\n' }],
  [`git -C ${root} show`, { out: configured }],
  ['git -C', { out: 'abc1234\n' }],
];

/** The machine's deploy state for acme/shop, under XDG_STATE_HOME. */
const machineState = () => path.join(root, 'state/clutch/acme/shop');

const realState = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'deploy-lock-'));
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

test('one deploy runs at a time on the machine, so no proof sees another deploy', async () => {
  const github = FakeRun.fake(repo());
  const gate = Promise.withResolvers<null>();
  const shipping = Promise.withResolvers<null>();
  const waiting = Promise.withResolvers<string>();
  let ships = 0;
  const run: Parameters<typeof Deploy.deploy>[1] = async (command, options) => {
    if (command.join(' ') === 'bun ship') {
      ships += 1;
      if (ships === 1) {
        shipping.resolve(null);
        await gate.promise;
      }
    }
    return github.run(command, options);
  };
  const first = Deploy.deploy(root, run, 'abc1234', () => {});
  await shipping.promise;
  const second = Deploy.deploy(root, run, 'abc1234', (l) => waiting.resolve(l));
  expect(await waiting.promise).toContain('Another deploy holds');
  // The second deploy waits on the lock while the first one is shipping.
  expect(ships).toBe(1);
  gate.resolve(null);
  expect(await Promise.all([first, second])).toEqual([0, 0]);
  // The first deploy posted its status before the second one shipped.
  const firstStatus = github.calls.findIndex((c) => c.includes('/statuses/'));
  const secondShip = github.calls.lastIndexOf('bun ship');
  expect(firstStatus).toBeGreaterThan(-1);
  expect(firstStatus).toBeLessThan(secondShip);
});

/** The id of a process that has exited. */
async function deadPid() {
  const gone = Bun.spawn(['true']);
  await gone.exited;
  return gone.pid;
}

test('a lock left by a process that is gone is taken over', async () => {
  await mkdir(machineState(), { recursive: true, mode: 0o700 });
  await writeFile(path.join(machineState(), 'deploy.lock'), `old-token ${await deadPid()}\n`);
  expect(await Deploy.deploy(root, FakeRun.fake(repo()).run, 'abc1234', () => {})).toBe(0);
  expect(await Bun.file(path.join(machineState(), 'deploy.lock')).exists()).toBe(false);
});

test('the state folder is keyed by the whole repository, and refuses any other shape', () => {
  expect(DeployLock.stateDir('Acme/Shop')).toBe(path.join(root, 'state/clutch/acme/shop'));
  expect(DeployLock.stateDir('other/shop')).not.toBe(DeployLock.stateDir('acme/shop'));
  for (const bad of ['shop', 'acme/shop/x', '../shop', 'acme/..', '']) {
    expect(() => DeployLock.stateDir(bad)).toThrow('is not an owner/name repository');
  }
});

test('the lock is private to the user, and an open state folder is refused', async () => {
  const release = await DeployLock.lock(machineState(), () => {});
  const folder = await stat(machineState());
  const file = await stat(path.join(machineState(), 'deploy.lock'));
  expect(folder.mode & 0o777).toBe(0o700);
  expect(file.mode & 0o777).toBe(0o600);
  await release();
  await chmod(machineState(), 0o755);
  await expect(DeployLock.lock(machineState(), () => {})).rejects.toThrow(
    `${machineState()} is open to other users (mode 755). Run chmod 700`,
  );
});

test('a release removes only a lock that still holds its own token', async () => {
  const release = await DeployLock.lock(machineState(), () => {});
  const file = path.join(machineState(), 'deploy.lock');
  // Another contender took the lock over in the meantime.
  await writeFile(file, `their-token ${process.pid}\n`);
  await release();
  expect(await readFile(file, 'utf-8')).toBe(`their-token ${process.pid}\n`);
});

/**
 * Starts `count` processes that each take the lock, write `in` and `out`
 * around a short critical section, and release it. Returns the log lines.
 */
async function contend(count: number) {
  const script = path.join(root, 'contender.ts');
  const log = path.join(root, 'sections.log');
  await writeFile(
    script,
    `import { appendFileSync } from 'node:fs';
import { lock } from ${JSON.stringify(path.resolve(import.meta.dir, 'deploy-lock.ts'))};
const [dir, log] = process.argv.slice(2);
const release = await lock(dir, () => {});
appendFileSync(log, \`in \${process.pid}\\n\`);
await Bun.sleep(20);
appendFileSync(log, \`out \${process.pid}\\n\`);
await release();
`,
  );
  const contenders = Array.from({ length: count }, () =>
    Bun.spawn([process.execPath, script, machineState(), log], { stderr: 'pipe' }),
  );
  const codes = await Promise.all(contenders.map((child) => child.exited));
  expect(codes).toEqual(Array.from({ length: count }, () => 0));
  const sections = await readFile(log, 'utf-8');
  return sections.split('\n').filter(Boolean);
}

/** Each section closes before the next one opens, and every contender had one. */
function expectNoOverlap(lines: string[], count: number) {
  expect(lines).toHaveLength(count * 2);
  for (let index = 0; index < lines.length; index += 2) {
    const [enter, pid] = (lines[index] ?? '').split(' ');
    expect(enter).toBe('in');
    expect(lines[index + 1]).toBe(`out ${pid}`);
  }
}

test('many processes that contend for the lock never overlap', async () => {
  expectNoOverlap(await contend(8), 8);
  expect(await Bun.file(path.join(machineState(), 'deploy.lock')).exists()).toBe(false);
});

test('many processes that find the same stale lock take it over one at a time', async () => {
  await mkdir(machineState(), { recursive: true, mode: 0o700 });
  await writeFile(path.join(machineState(), 'deploy.lock'), `old-token ${await deadPid()}\n`);
  expectNoOverlap(await contend(8), 8);
});

/** A stale lock, and a takeover guard that `guard` holds, changed `ago` milliseconds back. */
async function staleLockUnderGuard(guard: string, ago: number) {
  await mkdir(machineState(), { recursive: true, mode: 0o700 });
  await writeFile(path.join(machineState(), 'deploy.lock'), `old-token ${await deadPid()}\n`);
  const file = path.join(machineState(), 'deploy.lock.takeover');
  await writeFile(file, guard);
  const then = new Date(Date.now() - ago);
  await utimes(file, then, then);
  return file;
}

test('a takeover guard whose holder is paused, however long, is never expired', async () => {
  // The guard's holder is alive but stopped mid-takeover, long past any timeout.
  const paused = Bun.spawn(['sleep', '60']);
  const guard = await staleLockUnderGuard(`their-token ${paused.pid}\n`, 10 * 60_000);
  try {
    const waiting = Promise.withResolvers<string>();
    const taking = DeployLock.lock(machineState(), (line) => waiting.resolve(line));
    // It found the stale lock, could not take the guard, and waits.
    expect(await waiting.promise).toContain('Another deploy holds');
    expect(await readFile(guard, 'utf-8')).toBe(`their-token ${paused.pid}\n`);
    expect(await readFile(path.join(machineState(), 'deploy.lock'), 'utf-8')).toStartWith(
      'old-token ',
    );
    // Once the holder is gone, its guard expires and the lock is taken over.
    paused.kill();
    await paused.exited;
    const release = await taking;
    const held = await readFile(path.join(machineState(), 'deploy.lock'), 'utf-8');
    expect(held).toEndWith(` ${process.pid}\n`);
    await release();
  } finally {
    paused.kill();
  }
});

test('an empty takeover guard expires only after a minute', async () => {
  await staleLockUnderGuard('', 2 * 60_000);
  const release = await DeployLock.lock(machineState(), () => {});
  await release();
  expect(await Bun.file(path.join(machineState(), 'deploy.lock')).exists()).toBe(false);
});
