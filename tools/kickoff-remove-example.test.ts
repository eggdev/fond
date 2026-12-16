import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as KickoffRemoveExample from '@tools/kickoff-remove-example';

const repoRoot = path.resolve(import.meta.dir, '..');

// The weekly kickoff proof runs the removal for real. This holds each edit to the tree on every
// validate, so a template change that moves an anchor fails here, by file, first.
test('each edit of the notes removal finds its text in this tree, or the example is gone', async () => {
  const planned = await KickoffRemoveExample.planEdits(repoRoot);
  if (
    !KickoffRemoveExample.exampleFolders.some((folder) => existsSync(path.join(repoRoot, folder)))
  ) {
    expect(planned).toEqual([]);
    return;
  }
  const files = planned.map((edit) => edit.file);
  expect(files).toEqual(expect.arrayContaining(KickoffRemoveExample.editedFiles));
  for (const edit of planned) {
    expect(edit.next).not.toMatch(/@(?:repo|features)\/notes\//u);
    expect(edit.file.startsWith('packages/design-system/')).toBe(false);
  }
  for (const host of ['web', 'native']) {
    const app = planned.find((edit) => edit.file === `apps/${host}/src/app.ts`);
    expect(app?.next).not.toMatch(/\bNotes\b/u);
    expect(app?.next).toContain('kickoffHome');
    expect(app?.next).not.toContain('ownsWorkspace');
    expect(app?.next).toContain('const destinations:');
  }
  const record = planned.find((edit) => edit.file === 'docs/design/proposals/notes-list.md');
  expect(record?.next).toContain('status: historical');
  const nativeTest = planned.find((edit) => edit.file === 'apps/native/src/app.test.ts');
  expect(nativeTest?.next).toContain('Define.clientOf([accessClient])');
  const primitivesEdit = planned.find(
    (edit) => edit.file === 'docs/contributing/architecture/primitives.yaml',
  );
  expect(primitivesEdit?.next).not.toContain('features/notes/');
  expect(primitivesEdit?.next).toContain('design-system');
});

function git(cwd: string, ...args: string[]) {
  const run = Bun.spawnSync(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd });
  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')}: ${run.stderr.toString()}`);
  }
}

test('the removal runs only on a branch from the template starter', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'remove-example-'));
  try {
    await writeFile(path.join(root, 'KICKOFF.md'), '# Kickoff\n');
    git(root, 'init', '--quiet', '--initial-branch=main');
    git(root, 'add', '--all');
    git(root, 'commit', '--quiet', '--no-verify', '--message', 'Initial commit');
    // No remote: nothing names the base.
    expect(await KickoffRemoveExample.refusal(root)).toContain('not the template starter');
    git(root, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    expect(await KickoffRemoveExample.refusal(root)).toBeNull();
    // A main past the starter, such as Clutch itself or a project after kickoff.
    git(root, 'commit', '--quiet', '--no-verify', '--allow-empty', '--message', 'Later');
    git(root, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    expect(await KickoffRemoveExample.refusal(root)).toContain('not the template starter');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
