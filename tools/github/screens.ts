import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Github from '@tools/github/github';
import * as ScreensCapture from '@tools/github/screens-capture';
import type { Camera } from '@tools/github/screens-capture';
import * as ScreensGate from '@tools/github/screens-gate';
import type { Run } from '@tools/github/stack';

/**
 * `bun run pr shots`, and the screens steps of `pr open` and `pr body`. See
 * .agents/skills/deliver/references/pull-requests.md#screens.
 */

/** A camera for a run that may not take shots, so a test never starts a browser. */
export const noCamera: Camera = () =>
  Promise.resolve('This run of pr has no camera, so it captured no screens.');

/**
 * `pr shots <number>`: captures the screens of the PR's head and writes
 * them into its `## Screens` section. The checkout must be the PR's branch at
 * its pushed head, since the screens name that head. Returns the exit code.
 */
export async function shots(run: Run, root: string, number: string, camera: Camera) {
  const branch = await Github.must(run, ['git', 'branch', '--show-current']);
  const view = await run([
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'number,headRefName,headRefOid,baseRefName,body',
  ]);
  if (!view.ok) {
    throw new Error(`gh cannot read PR ${number}: ${view.err.trim()}`);
  }
  const pr = JSON.parse(view.out) as {
    number: number;
    headRefName: string;
    headRefOid: string;
    baseRefName: string;
    body: string;
  };
  if (pr.headRefName !== branch) {
    throw new Error(
      `Switch to ${pr.headRefName}, the branch of #${pr.number}, to capture its screens.`,
    );
  }
  const head = await Github.must(run, ['git', 'rev-parse', 'HEAD']);
  if (head !== pr.headRefOid) {
    throw new Error(
      `This checkout is at ${head.slice(0, 7)}, and #${pr.number} is at ${pr.headRefOid.slice(0, 7)}. The screens name the PR's head: push with \`bun run pr open\`, which captures them, or pull the branch.`,
    );
  }
  await Github.must(run, ['git', 'fetch', '--quiet', 'origin', pr.baseRefName]);
  const captured = await ScreensCapture.captureScreens(run, root, {
    base: pr.baseRefName,
    branch,
    camera,
  });
  if ('skipped' in captured) {
    console.log(captured.skipped);
    return 0;
  }
  if ('failed' in captured) {
    console.log(`No screens for #${pr.number}: ${captured.failed}`);
    return 1;
  }
  const dir = await mkdtemp(path.join(tmpdir(), 'clutch-body-'));
  try {
    const file = path.join(dir, 'body.md');
    await writeFile(file, ScreensGate.replaceScreens(pr.body ?? '', captured.section));
    await Github.setBody(run, String(pr.number), file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  console.log(`Wrote the screens of ${head.slice(0, 7)} into #${pr.number}.`);
  return 0;
}

/**
 * The screens step of `pr open`, after its last commit and before its push:
 * the screens name the head that it pushes. A body file that says
 * `Screens: none (<reason>)` keeps it. A failed capture is a note, so the PR
 * still opens and its checks run, and `pr merge` refuses it until
 * `pr shots` adds them.
 */
export async function screensOnOpen(
  run: Run,
  root: string,
  options: { base: string; branch: string; bodyFile: string; camera: Camera },
) {
  const file = Bun.file(path.resolve(root, options.bodyFile));
  if (!(await file.exists()) || ScreensGate.readScreens(await file.text()).none !== undefined) {
    return;
  }
  const captured = await ScreensCapture.captureScreens(run, root, options);
  if ('section' in captured) {
    await Bun.write(file, ScreensGate.replaceScreens(await file.text(), captured.section));
    console.log('Wrote the screens of the head into the body.');
  } else if ('failed' in captured) {
    console.log(
      `No screens for this head: ${captured.failed} Then run \`bun run pr shots\`. Until then, pr merge refuses the PR.`,
    );
  }
}

/**
 * Before `bun run pr body` or `pr open` replaces the body of PR `number`: when
 * the body file's `## Screens` section has no screens and no none line, it
 * takes the PR's current section, so a new body never drops screens that
 * `pr shots` wrote.
 */
export async function keepScreens(run: Run, number: string, bodyFile: string) {
  const file = Bun.file(bodyFile);
  if (!(await file.exists()) || ScreensGate.answered(await file.text())) {
    return;
  }
  const live = await run(['gh', 'pr', 'view', number, '--json', 'body', '--jq', '.body']);
  const block = live.ok ? ScreensGate.screensBlock(live.out) : undefined;
  if (block !== undefined && ScreensGate.answered(block)) {
    await Bun.write(file, ScreensGate.replaceScreens(await file.text(), block));
  }
}
