import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import * as Pr from '@tools/github/pr';

/** `pr open` on another open PR's branch: a plain stack of bases, with no GitHub stack link. */

test('open on a stacked base reuses the open PR, marks it ready, and links no GitHub stack', async () => {
  const gh = FakeRun.fake([
    FakeRun.trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    [
      'gh pr list --state open --head cl-024',
      {
        out: '[{"number":12,"baseRefName":"cl-007","url":"https://github.com/o/r/pull/12","isDraft":true}]',
      },
    ],
    [
      'gh pr list --state open --head cl-007',
      { out: '[{"number":10,"baseRefName":"cl-003","url":"u","isDraft":false}]' },
    ],
    ['gh pr list --state open --base cl-007', { out: '[{"number":12,"headRefName":"cl-024"}]' }],
  ]);
  expect(
    await Pr.runPr(
      ['open', '--title', 'feat: add it', '--body-file', 'body.md', '--base', 'cl-007'],
      gh.run,
      FakeRun.noWrite,
    ),
  ).toBe(0);
  expect(gh.calls).toContain(
    'gh api --method PATCH repos/{owner}/{repo}/pulls/12 --field body=@body.md --silent',
  );
  expect(gh.calls).toContain('gh pr ready 12');
  expect(gh.calls.some((call) => call.startsWith('git config branch.cl-024.clutchForkPoint'))).toBe(
    true,
  );
  expect(gh.calls.some((call) => call.startsWith('gh pr create'))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('gh pr edit'))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('gh stack'))).toBe(false);
});

test('open moves an existing PR to the base it names, as after a rebase onto another branch', async () => {
  const gh = FakeRun.fake([
    FakeRun.trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    [
      'gh pr list --state open --head cl-024',
      { out: '[{"number":12,"baseRefName":"main","url":"u12","isDraft":false}]' },
    ],
    [
      'gh pr list --state open --head cl-007',
      { out: '[{"number":10,"baseRefName":"main","url":"u10","isDraft":false}]' },
    ],
  ]);
  const args = ['open', '--title', 'feat: add it', '--body-file', 'body.md', '--force'];
  expect(await Pr.runPr([...args, '--base', 'cl-007'], gh.run, FakeRun.noWrite)).toBe(0);
  expect(gh.calls).toContain('gh pr edit 12 --base cl-007');
});

test('open refuses a stacked base before the push: no open PR on it, or another PR already on it', async () => {
  const args = ['open', '--title', 'feat: add it', '--body-file', 'body.md', '--base', 'cl-007'];
  const orphan = FakeRun.fake([FakeRun.trunk, ['git branch --show-current', { out: 'cl-024\n' }]]);
  await expect(Pr.runPr(args, orphan.run, FakeRun.noWrite)).rejects.toThrow(
    'No open PR has the head cl-007. Open that PR first, or pass --base main.',
  );
  const taken = FakeRun.fake([
    FakeRun.trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    [
      'gh pr list --state open --head cl-007',
      { out: '[{"number":10,"baseRefName":"main","url":"u","isDraft":false}]' },
    ],
    ['gh pr list --state open --base cl-007', { out: '[{"number":11,"headRefName":"cl-020"}]' }],
  ]);
  await expect(Pr.runPr(args, taken.run, FakeRun.noWrite)).rejects.toThrow(
    '#11 already sits on cl-007. Two open PRs on one base make no linear stack: rebase this branch onto the top branch of that stack, and pass that branch as --base.',
  );
  for (const gh of [orphan, taken]) {
    expect(gh.calls.some((call) => call.startsWith('git push'))).toBe(false);
  }
  // A PR that keeps its base, as in a sync after the PR below merged, opens again.
  const kept = FakeRun.fake([
    FakeRun.trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    [
      'gh pr list --state open --head cl-024',
      { out: '[{"number":12,"baseRefName":"cl-007","url":"u12","isDraft":false}]' },
    ],
    ['gh pr list --state open --base cl-007', { out: '[{"number":11,"headRefName":"cl-020"}]' }],
  ]);
  expect(await Pr.runPr([...args, '--force'], kept.run, FakeRun.noWrite)).toBe(0);
  expect(kept.calls).toContain('git push --set-upstream --force-with-lease origin HEAD');
});
