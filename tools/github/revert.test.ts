import { expect, test } from 'bun:test';

import * as Revert from '@tools/github/revert';
import type { Target } from '@tools/github/revert';
import type { Result, Run } from '@tools/github/stack';
import * as Changeset from '@tools/release/changeset';

const sha = 'abc1234def5678';
const dir = '/tmp/clutch-revert-test';

/** A fake runner for a merge commit with two parents. `answers` override by command prefix. */
function fake(answers: [string, Partial<Result> | Partial<Result>[]][] = []) {
  const calls: string[] = [];
  const used = new Map<string, number>();
  const defaults: [string, Partial<Result>][] = [
    ['git ls-remote', { ok: false }],
    ['git show-ref', { ok: false }],
    [`git -C ${dir} rev-list`, { out: `${sha} p1 p2\n` }],
    ['gh api user', { out: 'eggdev\n' }],
    ['gh pr create', { out: 'https://github.com/acme/shop/pull/90\n' }],
  ];
  const run: Run = (command) => {
    const line = command.join(' ');
    calls.push(line);
    const [prefix, value] =
      [...answers, ...defaults].find(([start]) => line.startsWith(start)) ?? [];
    let answer = value;
    if (Array.isArray(value) && prefix !== undefined) {
      const index = used.get(prefix) ?? 0;
      used.set(prefix, index + 1);
      answer = value[Math.min(index, value.length - 1)];
    }
    return Promise.resolve({ ok: true, out: '', err: '', ...(answer as Partial<Result>) });
  };
  return { run, calls };
}

const target: Target = {
  pr: '75',
  sha,
  title: 'docs(skills): add x (CL-119)',
  base: 'main',
  drill: false,
};

async function revert(gh: ReturnType<typeof fake>, change: Partial<Target> = {}) {
  const written: [string, string][] = [];
  const lines: string[] = [];
  const result = await Revert.runRevert(
    gh.run,
    'acme/shop',
    { ...target, ...change },
    {
      dir,
      write: (file, text) => {
        written.push([file.split('/').slice(-2).join('/'), text]);
        return Promise.resolve();
      },
      log: (line) => lines.push(line),
    },
  );
  return { ...result, written, lines };
}

test('the revert title is a conventional revert: that fits one commit line', () => {
  expect(Revert.revertTitle('feat(cli): add x (CL-1)')).toBe('revert: feat(cli): add x (CL-1)');
  const long = Revert.revertTitle(`feat(cli): ${'word '.repeat(20)}`);
  expect(long.length).toBeLessThanOrEqual(72);
  expect(long).toStartWith('revert: feat(cli): word');
  expect(long).toEndWith('...');
});

test('a merged PR is reverted in a temporary worktree on revert/<n>, pushed as the user and linked', async () => {
  const gh = fake();
  const { code, url, written, lines } = await revert(gh);
  expect(code).toBe(0);
  expect(url).toBe('https://github.com/acme/shop/pull/90');
  expect(gh.calls).toContain(`git worktree add --quiet -b revert/75 ${dir} origin/main`);
  expect(gh.calls).toContain(`git -C ${dir} revert --no-commit -m 1 ${sha}`);
  expect(written).toEqual([
    [
      '.changeset/revert-75.md',
      `---\n'${await Changeset.packageName(process.cwd())}': patch\n---\n\nrevert: docs(skills): add x (CL-119)\n`,
    ],
  ]);
  expect(gh.calls).toContain(`bun install --frozen-lockfile --silent --cwd ${dir}`);
  expect(gh.calls).toContain(
    `git -C ${dir} commit --message revert: docs(skills): add x (CL-119)\n\nThis reverts #75, merge commit ${sha}.`,
  );
  expect(gh.calls).toContain(`git -C ${dir} push origin HEAD:refs/heads/revert/75`);
  const create = gh.calls.find((call) => call.startsWith('gh pr create')) ?? '';
  expect(create).toContain('--repo acme/shop');
  expect(create).toContain('--title revert: docs(skills): add x (CL-119)');
  expect(create).toContain(`Reverts #75 (merge commit ${sha})`);
  expect(create).toContain('auto-merge takes it once its checks pass');
  expect(gh.calls).toContain(
    'gh pr comment 75 --repo acme/shop --body Reverted in https://github.com/acme/shop/pull/90. Reply here with the reason for the revert, so the next change avoids it.',
  );
  // The worktree and its local branch go away, so the session's checkout stays as it was.
  expect(gh.calls.slice(-2)).toEqual([
    `git worktree remove --force ${dir}`,
    'git branch --delete --force revert/75',
  ]);
  expect(lines).toEqual(['Opened https://github.com/acme/shop/pull/90.']);
});

test('an auto-merged PR that is reverted gets a risk-tighten issue with its files and tiers', async () => {
  const risk = {
    tier: 'medium',
    files: [{ path: 'apps/web/src/a.ts', tier: 'medium', pattern: 'apps/**' }],
  };
  const gh = fake([
    ['gh api --paginate repos/acme/shop/issues/75/comments', { out: '901\n' }],
    ['bun tools/clutch.ts risk', { out: JSON.stringify(risk) }],
    ['gh issue create', { out: 'https://github.com/acme/shop/issues/91\n' }],
  ]);
  const { lines } = await revert(gh);
  // The enabled marker counts from a bot, or from the local CI login, which is the gh user.
  expect(gh.calls.find((call) => call.includes('issues/75/comments'))).toContain(
    '.user.login == "eggdev"',
  );
  expect(gh.calls).toContain(`bun tools/clutch.ts risk --base ${sha}^1 --head ${sha} --json`);
  const issue = gh.calls.find((call) => call.startsWith('gh issue create')) ?? '';
  expect(issue).toContain('--label risk-tighten');
  expect(issue).toContain('- `apps/web/src/a.ts`: medium (apps/**)');
  expect(lines.at(-1)).toBe(
    'Auto-merge merged #75. Filed https://github.com/acme/shop/issues/91 to tighten its path.',
  );
});

test('a drill revert carries the drill label, says so, and files no tighten issue', async () => {
  const gh = fake([
    ['gh api --paginate repos/acme/shop/issues/75/comments', { out: '901\n' }],
    ['bun tools/clutch.ts risk', { out: '{"tier":"medium","files":[]}' }],
  ]);
  const { code } = await revert(gh, { drill: true });
  expect(code).toBe(0);
  const create = gh.calls.find((call) => call.startsWith('gh pr create')) ?? '';
  expect(create).toContain('--label drill');
  expect(create).toContain('This is a rehearsal: the original PR carries `drill`');
  expect(gh.calls.some((call) => call.startsWith('bun tools/clutch.ts risk'))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('gh issue create'))).toBe(false);
  const plain = fake();
  await revert(plain);
  const created = plain.calls.find((call) => call.startsWith('gh pr create')) ?? '';
  expect(created).not.toContain('--label');
  expect(created).not.toContain('rehearsal');
});

test('a single-parent commit reverts without -m, and an existing branch is left alone', async () => {
  const squash = fake([[`git -C ${dir} rev-list`, { out: `${sha} p1\n` }]]);
  await revert(squash);
  expect(squash.calls).toContain(`git -C ${dir} revert --no-commit ${sha}`);
  const again = fake([['git ls-remote', { ok: true }]]);
  const { code, lines } = await revert(again);
  expect(code).toBe(0);
  expect(again.calls).toHaveLength(1);
  expect(lines).toEqual(['revert/75 already exists. Its revert PR is open or done.']);
});

test('a conflicting revert aborts, comments on the PR, opens nothing and cleans up', async () => {
  const gh = fake([[`git -C ${dir} revert --no-commit`, { ok: false, err: 'conflict' }]]);
  const { code } = await revert(gh);
  expect(code).toBe(1);
  expect(gh.calls).toContain(`git -C ${dir} revert --abort`);
  expect(gh.calls.some((call) => call.startsWith('gh pr create'))).toBe(false);
  expect(gh.calls.find((call) => call.startsWith('gh pr comment 75'))).toContain(
    'does not apply cleanly',
  );
  expect(gh.calls).toContain(`git worktree remove --force ${dir}`);
});

const mergedView = (state: string, oid: string | null) =>
  fake([
    [
      'gh pr view 75',
      {
        out: JSON.stringify({
          state,
          mergeCommit: oid ? { oid } : null,
          title: 'feat: x',
          baseRefName: 'main',
          labels: [{ name: 'drill' }],
        }),
      },
    ],
  ]);

test('the target is the merged PR, with its drill label, and an open PR has none', async () => {
  expect(await Revert.targetOf(mergedView('MERGED', sha).run, 'acme/shop', '75')).toEqual({
    pr: '75',
    sha,
    title: 'feat: x',
    base: 'main',
    drill: true,
  });
  await expect(Revert.targetOf(mergedView('OPEN', null).run, 'acme/shop', '75')).rejects.toThrow(
    '#75 is open, not merged',
  );
});

test('a revert removes only what it made, and says what it could not remove', async () => {
  // The add failed after it made the branch: delete the branch, and remove no worktree.
  const halfway = fake([
    ['git worktree add', { ok: false, err: 'fatal: could not create directory' }],
    ['git show-ref', [{ ok: false }, { ok: true }]],
  ]);
  await expect(revert(halfway)).rejects.toThrow('git worktree add /tmp/clutch-revert-test failed');
  expect(halfway.calls).toContain('git branch --delete --force revert/75');
  expect(halfway.calls.some((call) => call.startsWith('git worktree remove'))).toBe(false);
  // The revert opened its PR, but the worktree would not go: say so, with the command.
  const stuck = fake([['git worktree remove', { ok: false, err: 'locked' }]]);
  const lines: string[] = [];
  await expect(
    Revert.runRevert(stuck.run, 'acme/shop', target, {
      dir,
      write: () => Promise.resolve(),
      log: (line) => lines.push(line),
    }),
  ).rejects.toThrow('The revert ran, but its cleanup left 1 item(s).');
  expect(lines).toContain('Opened https://github.com/acme/shop/pull/90.');
  expect(lines).toContain(
    `Cleanup failed: the worktree ${dir} remains. Run: git worktree remove --force ${dir}`,
  );
});

test('a local revert branch from an earlier run stops the revert before it makes anything', async () => {
  const gh = fake([['git show-ref', { ok: true }]]);
  await expect(revert(gh)).rejects.toThrow(
    'The local branch revert/75 is left from an earlier revert.',
  );
  expect(gh.calls.some((call) => call.startsWith('git worktree'))).toBe(false);
});
