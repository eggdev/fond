import { expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Pr from '@tools/github/pr';
import type { Camera } from '@tools/github/screens-capture';
import type { Result, Run } from '@tools/github/stack';
import * as ConsoleGuard from '@tools/testing/console-guard';

/** A fake runner. It answers each command from `answers` by prefix and records the calls. */
function fake(answers: [string, Partial<Result>][]) {
  const calls: string[] = [];
  const run: Run = (command) => {
    const line = command.join(' ');
    calls.push(line);
    const answer = answers.find(([prefix]) => line.startsWith(prefix))?.[1] ?? {};
    return Promise.resolve({ ok: true, out: '', err: '', ...answer });
  };
  return { run, calls };
}

/** A fake writer that records each file instead of writing it. */
const written: string[] = [];
const noWrite = (file: string) => {
  written.push(file);
  return Promise.resolve();
};

const trunk: [string, Partial<Result>] = ['gh repo view', { out: 'main\n' }];

test('open on the default branch base creates a ready PR and links no stack', async () => {
  const gh = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    ['gh pr list --state open --head cl-024', { out: '[]' }],
  ]);
  let created = false;
  const run: Run = (command, options) => {
    const line = command.join(' ');
    if (line.startsWith('gh pr create')) {
      created = true;
    }
    if (created && line.startsWith('gh pr list --state open --head cl-024')) {
      return Promise.resolve({
        ok: true,
        out: '[{"number":12,"baseRefName":"main","url":"https://github.com/o/r/pull/12","isDraft":false}]',
        err: '',
      });
    }
    return gh.run(command, options);
  };
  expect(
    await Pr.runPr(['open', '--title', 'feat: add it', '--body-file', 'body.md'], run, noWrite),
  ).toBe(0);
  expect(gh.calls).toContain('git push --set-upstream origin HEAD');
  expect(gh.calls).toContain(
    'gh pr create --base main --head cl-024 --title feat: add it --body-file body.md',
  );
  expect(gh.calls.some((call) => call.startsWith('gh stack'))).toBe(false);
  expect(gh.calls.some((call) => call.includes('--draft'))).toBe(false);
});

test('doctor reports a gh that does not match mise.toml, and a missing sign-in', async () => {
  const old = fake([
    ['gh --version', { out: 'gh version 2.45.0 (2026-03-17)' }],
    ['gh auth status', { ok: false }],
  ]);
  ConsoleGuard.allowConsole(
    'error',
    'gh is 2.45.0, but mise.toml pins 2.103.3. Run: mise install, then use mise exec -- bun run pr.',
  );
  ConsoleGuard.allowConsole('error', 'gh is not signed in. Run: gh auth login');
  expect(await Pr.runPr(['doctor'], old.run, noWrite)).toBe(1);

  const ready = fake([['gh --version', { out: 'gh version 2.103.3 (2026-10-26)' }]]);
  expect(await Pr.runPr(['doctor'], ready.run, noWrite)).toBe(0);
  expect(ready.calls.some((call) => call.startsWith('gh extension'))).toBe(false);
});

test('--help prints the usage, runs no command and exits 0', async () => {
  const gh = fake([]);
  expect(await Pr.runPr(['--help'], gh.run, noWrite)).toBe(0);
  expect(gh.calls).toEqual([]);
  expect(Pr.usage).toContain('bun run pr merge <number>');
});

test('a wrong command or missing flag gives the usage', async () => {
  const gh = fake([]);
  await expect(Pr.runPr(['close', '1'], gh.run, noWrite)).rejects.toThrow('Usage: bun run pr');
  await expect(Pr.runPr(['open', '--title', 'fix: x'], gh.run, noWrite)).rejects.toThrow(
    'open needs --title and --body-file',
  );
});

test('a rejected push names --force, and --force pushes with a lease', async () => {
  const rejected = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    ['git push', { ok: false }],
  ]);
  await expect(
    Pr.runPr(['open', '--title', 'fix: x', '--body-file', 'b.md'], rejected.run, noWrite),
  ).rejects.toThrow('run open again with --force');

  const forced = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    [
      'gh pr list --state open --head cl-024',
      { out: '[{"number":12,"baseRefName":"main","url":"u","isDraft":false}]' },
    ],
  ]);
  expect(
    await Pr.runPr(
      ['open', '--title', 'fix: x', '--body-file', 'b.md', '--force'],
      forced.run,
      noWrite,
    ),
  ).toBe(0);
  expect(forced.calls).toContain('git push --set-upstream --force-with-lease origin HEAD');
});

test('open refuses a PR title that is not a conventional commit', async () => {
  const gh = fake([trunk]);
  await expect(
    Pr.runPr(['open', '--title', 'Add it', '--body-file', 'b.md'], gh.run, noWrite),
  ).rejects.toThrow('The PR title must be a conventional commit.');
  expect(gh.calls).toEqual([]);
});

test('open adds a changeset from the title when the branch has none, and keeps an existing one', async () => {
  written.length = 0;
  const bare = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-032\n' }],
    ['git diff --name-only --diff-filter=A', { out: '' }],
    [
      'gh pr list --state open --head cl-032',
      { out: '[{"number":40,"baseRefName":"main","url":"u","isDraft":false}]' },
    ],
  ]);
  await Pr.runPr(
    ['open', '--title', 'feat(release): add changesets', '--body-file', 'b.md'],
    bare.run,
    noWrite,
  );
  expect(written).toEqual(['.changeset/cl-032.md']);
  expect(bare.calls).toContain('git add .changeset/cl-032.md');
  expect(bare.calls).toContain(
    'git commit --quiet --message chore(changeset): add a minor changeset for this PR -- .changeset/cl-032.md',
  );

  written.length = 0;
  const ready = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-032\n' }],
    ['git diff --name-only --diff-filter=A', { out: '.changeset/cl-032.md\n' }],
    [
      'gh pr list --state open --head cl-032',
      { out: '[{"number":40,"baseRefName":"main","url":"u","isDraft":false}]' },
    ],
  ]);
  await Pr.runPr(['open', '--title', 'fix: x', '--body-file', 'b.md'], ready.run, noWrite);
  expect(written).toEqual([]);
});

test('an added .changeset/README.md is not a changeset', async () => {
  written.length = 0;
  const gh = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-032b\n' }],
    ['git diff --name-only --diff-filter=A', { out: '.changeset/README.md\n' }],
    [
      'gh pr list --state open --head cl-032b',
      { out: '[{"number":39,"baseRefName":"main","url":"u","isDraft":false}]' },
    ],
  ]);
  await Pr.runPr(['open', '--title', 'feat: add it', '--body-file', 'b.md'], gh.run, noWrite);
  expect(written).toEqual(['.changeset/cl-032b.md']);
});

const clock = { now: () => 0, sleep: () => Promise.resolve() };

test('open opens the PR as the user, with no workflow', async () => {
  let created = false;
  const gh = fake([trunk, ['git branch --show-current', { out: 'cl-024\n' }]]);
  const run: Run = (command, options) => {
    const line = command.join(' ');
    if (line.startsWith('gh pr create')) {
      created = true;
    }
    if (line.startsWith('gh pr list --state open --head cl-024')) {
      gh.calls.push(line);
      return Promise.resolve({
        ok: true,
        out: created ? '[{"number":13,"baseRefName":"main","url":"u","isDraft":false}]' : '[]',
        err: '',
      });
    }
    return gh.run(command, options);
  };
  expect(
    await Pr.runPr(['open', '--title', 'fix: x', '--body-file', 'body.md'], run, noWrite),
  ).toBe(0);
  expect(gh.calls).toContain(
    'gh pr create --base main --head cl-024 --title fix: x --body-file body.md',
  );
  expect(gh.calls.some((call) => call.includes('workflow'))).toBe(false);
  const refused = fake([
    trunk,
    ['git branch --show-current', { out: 'cl-024\n' }],
    ['gh pr create', { ok: false, err: 'a pull request already exists' }],
  ]);
  await expect(
    Pr.runPr(['open', '--title', 'fix: x', '--body-file', 'body.md'], refused.run, noWrite),
  ).rejects.toThrow('a pull request already exists');
});

test('merge refuses while GitHub wants a review, and names who must review', async () => {
  const pending = fake([
    trunk,
    [
      'gh pr view 14',
      {
        out: JSON.stringify({
          baseRefName: 'main',
          headRefName: 'cl-024',
          reviewDecision: 'REVIEW_REQUIRED',
          reviewRequests: [{ login: 'eggdev' }, { slug: 'core' }],
          latestReviews: [],
        }),
      },
    ],
  ]);
  await expect(Pr.runPr(['merge', '14'], pending.run, noWrite, clock)).rejects.toThrow(
    '#14 needs an approving review from @eggdev, the core team before it merges.',
  );
  expect(pending.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  const changes = fake([
    trunk,
    [
      'gh pr view 15',
      {
        out: JSON.stringify({
          baseRefName: 'main',
          headRefName: 'cl-025',
          reviewDecision: 'CHANGES_REQUESTED',
          reviewRequests: [],
          latestReviews: [{ author: { login: 'eggdev' }, state: 'CHANGES_REQUESTED' }],
        }),
      },
    ],
  ]);
  await expect(Pr.runPr(['merge', '15'], changes.run, noWrite, clock)).rejects.toThrow(
    '#15 has changes requested by @eggdev.',
  );
  // A ruleset's code owner review: no reviewDecision, but blocked with the owner requested.
  const ruleset = fake([
    trunk,
    [
      'gh pr view 16',
      {
        out: JSON.stringify({
          baseRefName: 'main',
          headRefName: 'cl-026',
          reviewDecision: '',
          mergeStateStatus: 'BLOCKED',
          reviewRequests: [{ login: 'eggdev' }],
          latestReviews: [],
        }),
      },
    ],
  ]);
  await expect(Pr.runPr(['merge', '16'], ruleset.run, noWrite, clock)).rejects.toThrow(
    '#16 needs an approving review from @eggdev before it merges.',
  );
});

test('open captures the screens of a visible change, and puts them on the evidence ref before the push', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'pr-open-screens-'));
  try {
    const body = path.join(dir, 'body.md');
    await writeFile(
      body,
      '## Intent\n\nA change.\n\n## Screens\n\n`bun run pr shots` fills this section.\n',
    );
    const png = path.join(dir, 'sign-in-mobile-light.png');
    // The smallest whole PNG shape: the evidence ref takes nothing else.
    await writeFile(
      png,
      Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae,
        0x42, 0x60, 0x82,
      ]),
    );
    const ran: string[] = [];
    const camera: Camera = (_root, selected) => {
      ran.push(...selected.map((journey) => journey.id));
      return Promise.resolve([
        { feature: 'auth', name: 'sign-in', width: 'mobile', scheme: 'light', file: png },
        { feature: 'auth', name: 'sign-in', width: 'desktop', scheme: 'light', file: png },
      ]);
    };
    const head = 'a'.repeat(40);
    const gh = fake([
      trunk,
      ['git branch --show-current', { out: 'cl-040\n' }],
      ['git diff --name-only --diff-filter=A', { out: '.changeset/cl-040.md\n' }],
      ['git diff --name-only origin/main...HEAD', { out: 'features/auth/web/auth-screens.ts\n' }],
      ['git rev-parse HEAD', { out: `${head}\n` }],
      ['git merge-base origin/main HEAD', { out: `${'b'.repeat(40)}\n` }],
      ['gh api repos/{owner}/{repo}/git/ref/', { ok: false }],
      ['gh api --method POST repos/{owner}/{repo}/git/commits', { out: `${'e'.repeat(40)}\n` }],
      ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
      [
        'gh pr list --state open --head cl-040',
        { out: '[{"number":41,"baseRefName":"main","url":"u","isDraft":false}]' },
      ],
    ]);
    const open = ['open', '--title', 'feat(auth): show it', '--body-file', body];
    expect(await Pr.runPr(open, gh.run, noWrite, clock, undefined, camera)).toBe(0);
    expect(ran).toContain('sign-in');
    const evidence = gh.calls.findIndex((call) =>
      call.includes('git/refs -f ref=refs/clutch/screens/cl-040'),
    );
    expect(evidence).toBeGreaterThan(-1);
    expect(evidence).toBeLessThan(gh.calls.indexOf('git push --set-upstream origin HEAD'));
    const text = await readFile(body, 'utf-8');
    expect(text).toContain(`<!-- clutch-screens head=${head} evidence=${'e'.repeat(40)} -->`);
    expect(text).not.toContain('fills this section');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('pr shots takes one PR number', async () => {
  const gh = fake([
    ['git branch --show-current', { out: 'cl-040\n' }],
    ['gh pr view 41', { ok: false, err: 'no pull requests found' }],
  ]);
  await expect(Pr.runPr(['shots'], gh.run, noWrite)).rejects.toThrow('Usage: bun run pr');
  await expect(Pr.runPr(['shots', '41'], gh.run, noWrite)).rejects.toThrow(
    'gh cannot read PR 41: no pull requests found',
  );
  expect(Pr.usage).toContain('bun run pr shots <number>');
});
