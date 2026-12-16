import path from 'node:path';

import * as Branch from '@tools/github/branch';
import * as Github from '@tools/github/github';
import * as Screens from '@tools/github/screens';
import type { Camera } from '@tools/github/screens-capture';
import type { Run } from '@tools/github/stack';
import * as Ticket from '@tools/github/ticket';
import * as VerificationRecord from '@tools/github/verification-record';
import type { OpenOptions } from '@tools/github/verification-record';
import * as CommitMsg from '@tools/hooks/commit-msg';
import * as Changeset from '@tools/release/changeset';

/**
 * `bun run pr open`: opens the branch's PR ready for review, or replaces the
 * body of its open PR. A PR on another open PR's branch joins a plain chain
 * of bases, never a linked GitHub stack. See
 * .agents/skills/deliver/references/pull-requests.md#open-a-pull-request.
 */

/** Writes a file at a path inside the repository. Tests pass a fake. */
export type Write = (file: string, text: string) => Promise<void>;

/**
 * Adds a changeset when the branch has none: its bump comes from the
 * conventional title, and its summary is the title. Then commits it.
 */
async function ensureChangeset(
  run: Run,
  write: Write,
  pr: { root: string; base: string; branch: string; title: string },
) {
  const { root, base, branch, title } = pr;
  const added = await Github.must(run, [
    'git',
    'diff',
    '--name-only',
    '--diff-filter=A',
    `origin/${base}...HEAD`,
    '--',
    Changeset.changesetDir,
  ]);
  if (
    added.split('\n').some((file) => file.endsWith('.md') && path.basename(file) !== 'README.md')
  ) {
    return;
  }
  const file = `${Changeset.changesetDir}/${branch.replaceAll(/[^\w-]+/gu, '-')}.md`;
  const bump = Changeset.bumpOf(title);
  await write(file, Changeset.changesetText(await Changeset.packageName(root), bump, title));
  await Github.must(run, ['git', 'add', file]);
  await Github.must(run, [
    'git',
    'commit',
    '--quiet',
    '--message',
    `chore(changeset): add a ${bump} changeset for this PR`,
    // Only the changeset. Anything else that is staged stays staged.
    '--',
    file,
  ]);
}

/**
 * Refuses a base that a stack cannot take: a branch that no open PR has as its
 * head, or one that another open PR already sits on. A stack is linear, so
 * `pr merge` takes it from the bottom up and points each next PR at the
 * default branch.
 */
async function checkStackBase(run: Run, pr: { branch: string; base: string; trunk: string }) {
  const { branch, base, trunk } = pr;
  if (!(await Github.prWithHead(run, base))) {
    throw new Error(
      `No open PR has the head ${base}. Open that PR first, or pass --base ${trunk}.`,
    );
  }
  const out = await Github.must(run, [
    'gh',
    'pr',
    'list',
    '--state',
    'open',
    '--base',
    base,
    '--json',
    'number,headRefName',
  ]);
  const other = (JSON.parse(out || '[]') as { number: number; headRefName: string }[]).find(
    (each) => each.headRefName !== branch,
  );
  if (other) {
    throw new Error(
      `#${other.number} already sits on ${base}. Two open PRs on one base make no linear stack: rebase this branch onto the top branch of that stack, and pass that branch as --base.`,
    );
  }
}

/**
 * Replaces the body of the branch's open PR and keeps its screens. A branch
 * rebased onto another one moves its PR there with an explicit `--base`.
 */
async function updatePr(
  run: Run,
  existing: { number: number; base: string },
  update: { root: string; bodyFile: string; base: string | undefined },
) {
  const number = String(existing.number);
  await Screens.keepScreens(run, number, path.resolve(update.root, update.bodyFile));
  await Github.setBody(run, number, update.bodyFile);
  if (update.base !== undefined && existing.base !== update.base) {
    await Github.must(run, ['gh', 'pr', 'edit', number, '--base', update.base]);
  }
}

/** Opens a new PR as the user, with their `gh` login. */
async function createPr(
  run: Run,
  pr: { branch: string; base: string; title: string; bodyFile: string },
) {
  const { branch, base, title, bodyFile } = pr;
  await Github.must(run, [
    'gh',
    'pr',
    'create',
    '--base',
    base,
    '--head',
    branch,
    '--title',
    title,
    '--body-file',
    bodyFile,
  ]);
  return Github.prWithHead(run, branch);
}

/**
 * Opens the PR, or replaces its body. `usage` is the CLI's usage text, and
 * `camera` takes the screens of a user-visible change. Returns the exit code.
 */
export async function open(
  run: Run,
  root: string,
  options: OpenOptions,
  tools: { write: Write; camera: Camera; usage: string },
) {
  const { title, 'body-file': bodyFile } = options;
  if (!title || !bodyFile) {
    throw new Error(`open needs --title and --body-file.\n${tools.usage}`);
  }
  const problem = CommitMsg.conventionalProblem(title);
  if (problem) {
    throw new Error(`The PR title must be a conventional commit. ${problem}`);
  }
  const trunk = await Github.defaultBranch(run);
  const branch = await Github.must(run, ['git', 'branch', '--show-current']);
  const base = options.base ?? trunk;
  if (!branch || branch === trunk) {
    throw new Error(
      `Switch to the branch for this PR. The current branch is ${branch || 'detached'}.`,
    );
  }
  // The PR's link is known only once the PR exists, so a first open marks the issue done without it.
  const existing = await Github.prWithHead(run, branch);
  // A sync keeps the PR's base, even one whose PR has merged since.
  if (base !== trunk && existing?.base !== base) {
    await checkStackBase(run, { branch, base, trunk });
  }
  await VerificationRecord.recordVerification(run, root, {
    base,
    bodyFile,
    ...(options.unverified === undefined ? {} : { reason: options.unverified }),
    gate: true,
  });
  const ticket = await Ticket.stampTicket(run, branch, path.resolve(root, bodyFile));
  await ensureChangeset(run, tools.write, { root, base, branch, title });
  // Before the push: a merge can come as soon as the checks pass, so the head must already say done.
  await Branch.markBranchDone(run, root, branch, existing?.url);
  // After the last commit, so the screens name the head that the push sends.
  await Screens.screensOnOpen(run, root, { base, branch, bodyFile, camera: tools.camera });
  // After a rebase the branch needs a forced push. The lease refuses it when someone else pushed.
  const push = [
    'git',
    'push',
    '--set-upstream',
    ...(options.force ? ['--force-with-lease'] : []),
    'origin',
    'HEAD',
  ];
  const pushed = await run(push, { inherit: true });
  if (!pushed.ok) {
    throw new Error(
      options.force
        ? 'The push failed. Read the git output above.'
        : 'The push failed. Read the git output above. When a check failed, fix it. After a rebase of your own branch, run open again with --force.',
    );
  }
  let opened = existing;
  if (existing) {
    await updatePr(run, existing, { root, bodyFile, base: options.base });
  } else {
    opened = await createPr(run, { branch, base, title, bodyFile });
  }
  if (!opened) {
    throw new Error(`GitHub has no open PR for ${branch} after the create.`);
  }
  await Ticket.linkPullRequest(run, ticket, opened.url);
  if (opened.isDraft) {
    await Github.must(run, ['gh', 'pr', 'ready', String(opened.number)]);
  }
  if (base !== trunk) {
    await Branch.recordForkPoint(run, branch, base);
  }
  console.log(opened.url);
  return 0;
}
