import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as OutTsc from '@tools/out-tsc';
import * as Validate from '@tools/validate';

test('each run prints failing tasks in full', () => {
  expect(Validate.runManyArgs(['lint'])).toEqual([
    'run-many',
    '--outputStyle=static-failures-only',
    '-t',
    'lint',
  ]);
});

test('check runs a subset of validate', () => {
  expect(Validate.checkTargets.every((target) => Validate.validateTargets.includes(target))).toBe(
    true,
  );
  expect(Validate.validateTargets).toContain('checks');
});

test('validate --changed runs everything without a base, and nothing for no change', () => {
  expect(Validate.changedPlan(null, null)).toEqual({
    kind: 'full',
    steps: [Validate.runManyArgs(Validate.validateTargets)],
  });
  expect(Validate.changedPlan('abc', null).kind).toBe('full');
  expect(Validate.changedPlan('abc', [])).toEqual({ kind: 'none', steps: [] });
});

test('validate --changed runs only the root checks for a docs-only change', () => {
  expect(Validate.changedPlan('abc', ['docs/a.md', 'README.md', 'LICENSE'])).toEqual({
    kind: 'docs',
    steps: [Validate.runManyArgs(['checks'])],
  });
});

test('validate --changed runs the affected projects, then the root checks', () => {
  const plan = Validate.changedPlan('abc', ['apps/cli/src/main.ts', 'docs/a.md']);
  expect(plan.kind).toBe('affected');
  const [affected, checks] = plan.steps;
  if (affected === undefined) {
    throw new Error('The affected plan needs its first command.');
  }
  expect(affected.slice(0, 3)).toEqual([
    'affected',
    '--base=abc',
    '--outputStyle=static-failures-only',
  ]);
  expect(affected).not.toContain('checks');
  // Every other validate target runs on the affected projects.
  expect(affected.slice(4)).toEqual(
    Validate.validateTargets.filter((target) => target !== 'checks'),
  );
  expect(checks).toEqual(Validate.runManyArgs(['checks']));
});

test('validate --json lists each finding of each check that reported, with the exit code', () => {
  const finding = {
    id: 'check-file-size/over-limit',
    file: 'tools/large.ts',
    problem: '11 lines, limit 10.',
    fix: 'Split the file.',
  };
  const reported = { 'check-contract': [], 'check-copy': [], 'check-file-size': [finding] };
  expect(Validate.findingsDocument(1, reported)).toEqual({
    exitCode: 1,
    checks: ['check-contract', 'check-copy', 'check-file-size'],
    missing: [],
    findings: [finding],
  });
});

test('validate --json names a check that wrote no findings as missing', () => {
  // A check that stops before the end writes no file. It did not find nothing.
  expect(Validate.findingsDocument(1, { 'check-file-size': [] })).toEqual({
    exitCode: 1,
    checks: ['check-file-size'],
    missing: ['check-contract', 'check-copy'],
    findings: [],
  });
});

function fakeRun(target: string) {
  if (target === 'check-crash') {
    throw new Error('no such target');
  }
  if (target === 'check-killed') {
    return { signal: 'SIGKILL' };
  }
  return target === 'check-fake' ? 1 : 0;
}

const heading = 'Observed checks (they never block):';
const passed = 'The blocking checks passed, so validate exits with code 0.';

test('an observed check with a finding prints a warning, and validate still passes', () => {
  const lines: string[] = [];
  const targets = ['check-fake', 'check-clean', 'check-crash', 'check-killed'];
  // Outside CI. The test names it, so the form does not follow the machine that runs the test.
  expect(Validate.runObserved(0, targets, fakeRun, (line) => lines.push(line), false)).toBe(0);
  expect(lines).toEqual([
    heading,
    'Warning: check-fake would block: it exited with code 1. It is observed, so validate still passes.',
    'Warning: check-crash would block: it crashed: no such target. It is observed, so validate still passes.',
    'Warning: check-killed would block: the signal SIGKILL ended it. It is observed, so validate still passes.',
    passed,
  ]);
});

test('in CI an observed warning is an escaped annotation, and a blocking failure still fails', () => {
  const lines: string[] = [];
  expect(
    Validate.runObserved(
      1,
      ['check-a:b,c'],
      () => 1,
      (line) => lines.push(line),
      true,
    ),
  ).toBe(1);
  expect(lines[1]).toStartWith('::warning title=Observed check check-a%3Ab%2Cc::check-a:b,c would');
  expect(lines[2]).toBe('The blocking checks failed, so validate exits with code 1.');
  expect(Validate.escapeAnnotation('100% done\r\nnext')).toBe('100%25 done%0D%0Anext');
  expect(Validate.escapeAnnotation('a: b, c', true)).toBe('a%3A b%2C c');
});

test('with no observed targets, nothing runs and nothing prints', () => {
  const lines: string[] = [];
  const runs: string[] = [];
  const run = (target: string) => runs.push(target);
  expect(Validate.runObserved(0, [], run, (line) => lines.push(line))).toBe(0);
  expect([...runs, ...lines]).toEqual([]);
  expect(
    Validate.observedTargets.filter((target) => Validate.validateTargets.includes(target)),
  ).toEqual([]);
});

const nxTarget = (command: string) => ({
  executor: 'nx:run-commands',
  options: { command },
  cache: false,
});

test('validate runs a real observed target with Nx, and stops one at its limit', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'observe-'));
  try {
    await symlink(
      path.join(import.meta.dir, '..', 'node_modules'),
      path.join(root, 'node_modules'),
    );
    await writeFile(path.join(root, 'nx.json'), '{"neverConnectToCloud":true}');
    const targets = { 'check-fails': nxTarget('exit 3'), 'check-hangs': nxTarget('sleep 30') };
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'fake', nx: { targets } }),
    );
    const env = { ...process.env, NX_DAEMON: 'false', GITHUB_ACTIONS: '' };
    const lines: string[] = [];
    const options = { targets: ['check-fails', 'check-hangs'], cwd: root, limitSeconds: 3 };
    expect(await Validate.observe(0, env, options, (line) => lines.push(line))).toBe(0);
    expect(lines[1]).toContain('check-fails would block: it exited with code 1.');
    expect(lines[2]).toContain('check-hangs would block: it ran past the limit');
    expect(lines).toHaveLength(4);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 30_000);

test('prose checks are observed and absent from the blocking root checks', async () => {
  const manifest = await Bun.file(path.join(import.meta.dir, '../package.json')).json();
  for (const target of ['check-sentences', 'check-terms', 'check-docs-temporal']) {
    expect(Validate.observedTargets).toContain(target);
    expect(manifest.nx.targets.checks.dependsOn).not.toContain(target);
  }
});

test('validateEnv strips NO_COLOR while keeping other variables and overrides', () => {
  const env = Validate.validateEnv({ NO_COLOR: '1', PATH: '/bin' }, { CI: '1' });
  expect(env['NO_COLOR']).toBeUndefined();
  expect(env['PATH']).toBe('/bin');
  expect(env['CI']).toBe('1');
});

test('defaultParallelCount scales by both CPU cores and total RAM', () => {
  const GiB = 1024 ** 3;
  expect(Validate.defaultParallelCount(4, 16 * GiB)).toBe(3);
  expect(Validate.defaultParallelCount(8, 8 * GiB)).toBe(2);
  expect(Validate.defaultParallelCount(12, 16 * GiB)).toBe(4);
  expect(Validate.defaultParallelCount(12, 24 * GiB)).toBe(6);
  expect(Validate.defaultParallelCount(14, 36 * GiB)).toBe(9);
  expect(Validate.defaultParallelCount(20, 128 * GiB)).toBe(12);
});

test('cleanStaleOutTsc removes only out-tsc directories with missing sources or corrupt buildinfo', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'out-tsc-'));
  try {
    // Fresh package: tsbuildinfo and d.ts.map both point to existing source.
    await mkdir(path.join(root, 'packages/fresh/out-tsc/lib'), { recursive: true });
    await writeFile(path.join(root, 'packages/fresh/index.ts'), 'export const a = 1;\n');
    await writeFile(
      path.join(root, 'packages/fresh/out-tsc/lib/tsconfig.lib.tsbuildinfo'),
      JSON.stringify({ program: { fileNames: ['../../index.ts'] } }),
    );
    await writeFile(
      path.join(root, 'packages/fresh/out-tsc/lib/index.d.ts.map'),
      JSON.stringify({ sources: ['../../index.ts'] }),
    );

    // Stale tsbuildinfo: points to deleted file.
    await mkdir(path.join(root, 'packages/stale-info/out-tsc/lib'), { recursive: true });
    await writeFile(
      path.join(root, 'packages/stale-info/out-tsc/lib/tsconfig.lib.tsbuildinfo'),
      JSON.stringify({ program: { fileNames: ['../../deleted.ts'] } }),
    );

    // Stale declaration map: orphaned .d.ts.map for removed source.
    await mkdir(path.join(root, 'apps/stale-map/out-tsc/app'), { recursive: true });
    await writeFile(
      path.join(root, 'apps/stale-map/out-tsc/app/old.d.ts.map'),
      JSON.stringify({ sources: ['../../removed.ts'] }),
    );

    // Corrupt tsbuildinfo: invalid JSON.
    await mkdir(path.join(root, 'features/corrupt/out-tsc/lib'), { recursive: true });
    await writeFile(path.join(root, 'features/corrupt/out-tsc/lib/tsconfig.tsbuildinfo'), '{bad');

    // Addons workspace group: stale buildinfo in addons/ is also cleaned.
    await mkdir(path.join(root, 'addons/demo/out-tsc/lib'), { recursive: true });
    await writeFile(
      path.join(root, 'addons/demo/out-tsc/lib/tsconfig.lib.tsbuildinfo'),
      JSON.stringify({ program: { fileNames: ['../../gone.ts'] } }),
    );

    const cleaned = OutTsc.cleanStaleOutTsc(root);
    expect(cleaned).toEqual([
      'addons/demo/out-tsc',
      'apps/stale-map/out-tsc',
      'features/corrupt/out-tsc',
      'packages/stale-info/out-tsc',
    ]);
    expect(existsSync(path.join(root, 'packages/fresh/out-tsc'))).toBe(true);
    expect(existsSync(path.join(root, 'addons/demo/out-tsc'))).toBe(false);
    expect(existsSync(path.join(root, 'packages/stale-info/out-tsc'))).toBe(false);
    expect(existsSync(path.join(root, 'apps/stale-map/out-tsc'))).toBe(false);
    expect(existsSync(path.join(root, 'features/corrupt/out-tsc'))).toBe(false);
    expect(OutTsc.cleanStaleOutTsc(root)).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('out-tsc helpers ignore concurrent ENOENT when another run deletes files mid-scan', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'out-tsc-enoent-'));
  try {
    expect(
      OutTsc.filesEndingWith(path.join(root, 'packages/gone/out-tsc'), '.tsbuildinfo'),
    ).toEqual([]);
    expect(
      OutTsc.isBuildInfoStale(root, path.join(root, 'packages/gone/out-tsc/tsconfig.tsbuildinfo')),
    ).toBe(false);
    expect(
      OutTsc.isDeclarationMapStale(root, path.join(root, 'packages/gone/out-tsc/index.d.ts.map')),
    ).toBe(false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
