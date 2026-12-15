import { expect, test } from 'bun:test';

import * as Compute from '@/labels/compute';

const workspaces = ['apps/*', 'packages/*', 'tools/generators'];

test('the kind comes from the conventional type of the title', () => {
  expect(Compute.kindLabel('feat(cli)!: add x')?.name).toBe('kind/feat');
  expect(Compute.kindLabel('fix: y')?.name).toBe('kind/fix');
  expect(Compute.kindLabel('Merge pull request #1')).toBeUndefined();
  expect(Compute.kindLabel('wip: z')).toBeUndefined();
});

test('a workspace file is the area of its package, and any other file of its top folder', () => {
  expect(Compute.areaOf('apps/cli/src/main.ts', workspaces)).toBe('cli');
  expect(Compute.areaOf('packages/sync/index.ts', workspaces)).toBe('sync');
  expect(Compute.areaOf('tools/generators/x.ts', workspaces)).toBe('generators');
  expect(Compute.areaOf('tools/check-x.ts', workspaces)).toBe('tools');
  expect(Compute.areaOf('.github/workflows/ci.yml', workspaces)).toBe('github');
  expect(Compute.areaOf('package.json', workspaces)).toBe('root');
  // A file directly in the workspace parent belongs to no package.
  expect(Compute.areaOf('apps/README.md', workspaces)).toBe('apps');
});

test('workspaces come from the array or the packages form of package.json', () => {
  expect(Compute.workspaceGlobs({ workspaces: ['apps/*'] })).toEqual(['apps/*']);
  expect(Compute.workspaceGlobs({ workspaces: { packages: ['libs/*'] } })).toEqual(['libs/*']);
  expect(Compute.workspaceGlobs(null)).toEqual([]);
});

test('a change gets one kind and each area once, and the person labels are defined', () => {
  const labels = Compute.changeLabels(
    'docs: explain x',
    ['docs/a.md', 'docs/b.md', 'apps/cli/README.md'],
    workspaces,
  );
  expect(labels.apply.map((label) => label.name)).toEqual(['kind/docs', 'area/cli', 'area/docs']);
  expect(labels.define.map((label) => label.name)).toEqual([
    'kind/docs',
    'area/cli',
    'area/docs',
    'one-way-door',
    'revert',
    'drill',
    'babysit:stuck',
    'babysit:off',
    'needs-owner',
  ]);
  expect(labels.apply.map((label) => label.name)).not.toContain('revert');
  for (const label of labels.define) {
    expect(label.color).toMatch(/^[0-9a-f]{6}$/u);
    expect(label.description.length).toBeLessThanOrEqual(100);
  }
});

test('changed lines skip lockfiles, snapshots, the tracker, binaries and project excludes', () => {
  const numstat = [
    '10\t5\tsrc/a.ts',
    '400\t300\tbun.lock',
    '50\t0\tsrc/__snapshots__/a.test.ts.snap',
    '200\t0\tpackages/x/repo/migrations/1_init/snapshot.json',
    '20\t20\t.clutch/TRACKER.md',
    '-\t-\tassets/logo.png',
    '7\t3\tsrc/generated/api.ts',
  ].join('\n');
  expect(Compute.changedLines(numstat, [])).toBe(25);
  expect(Compute.changedLines(numstat, ['src/generated/**'])).toBe(15);
});

test('the size label follows the thresholds at their edges', () => {
  expect([0, 100, 101, 300, 301, 800, 801].map((lines) => Compute.sizeLabel(lines).name)).toEqual([
    'size/S',
    'size/S',
    'size/M',
    'size/M',
    'size/L',
    'size/L',
    'size/XL',
  ]);
});
