import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Branch from '@tools/github/branch';
import * as FakeRun from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';

/** A checkout with this clutch.yaml and these issue files, removed after `body`. */
async function checkout(yaml: string, issues: string[], body: (root: string) => Promise<void>) {
  const root = await mkdtemp(path.join(tmpdir(), 'branch-done-'));
  try {
    await writeFile(path.join(root, 'clutch.yaml'), yaml);
    await mkdir(path.join(root, '.clutch/issues'), { recursive: true });
    for (const id of issues) {
      await writeFile(path.join(root, `.clutch/issues/${id}.md`), `# ${id}\n`);
    }
    await body(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const tracked = (...ids: string[]): [string, Partial<Result>] => [
  'bun tools/clutch.ts issues --json',
  {
    out: JSON.stringify({
      issues: ids.map((id) => ({
        id,
        status: 'in_progress',
        pr: '',
        file: `.clutch/issues/${id}.md`,
      })),
    }),
  },
];

const shop = 'project: shop\ntickets:\n  prefix: SHOP\npr:\n  branchPrefix: shop/shop-\n';

test('an issue of 4 digits is marked done when its file is in .clutch/issues', async () => {
  await checkout('project: clutch\n', ['CL-1002'], async (root) => {
    const gh = FakeRun.fake([tracked('CL-1002')]);
    await Branch.markBranchDone(gh.run, root, 'clutch/cl-1002-workflows');
    expect(gh.calls).toContain('bun tools/clutch.ts issues set CL-1002 done');
    expect(gh.calls).toContain(
      'git commit --quiet --message chore(tracker): mark CL-1002 done -- .clutch/issues/CL-1002.md',
    );
  });
});

test('a ticket branch with no issue file reads no issue and commits nothing', async () => {
  await checkout('project: clutch\n', ['CL-1002'], async (root) => {
    const gh = FakeRun.fake([]);
    await Branch.markBranchDone(gh.run, root, 'clutch/cl-1000-fix-the-total');
    expect(gh.calls).toEqual([]);
  });
});

test("the project's prefix stands for the issue's letters, and another prefix names nothing", async () => {
  await checkout(shop, ['CL-201'], async (root) => {
    const gh = FakeRun.fake([tracked('CL-201')]);
    await Branch.markBranchDone(gh.run, root, 'shop/shop-201-cart');
    expect(gh.calls).toContain('bun tools/clutch.ts issues set CL-201 done');
    const other = FakeRun.fake([tracked('CL-201')]);
    await Branch.markBranchDone(other.run, root, 'clutch/cl-201-cart');
    expect(other.calls).toEqual([]);
  });
});
