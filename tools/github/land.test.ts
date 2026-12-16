import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as FakeRun from '@tools/github/fake-run';
import * as Land from '@tools/github/land';
import type { LandDeps } from '@tools/github/land';
import * as Pr from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

type Answers = [string, Partial<Result> | Partial<Result>[]][];

/** The git common dir of the fake repository, where land writes its record. */
let commonDir = '';
beforeEach(async () => {
  commonDir = await mkdtemp(path.join(tmpdir(), 'land-common-'));
});
afterEach(async () => {
  await rm(commonDir, { recursive: true, force: true });
});

const push =
  'git -c core.hooksPath=/dev/null -c credential.https://github.com.helper= -c credential.https://github.com.helper=!gh auth git-credential push';

/** A low-risk docs branch `clutch/cl-123-docs`, two commits ahead of main, with Sprig at `medium`. Earlier answers win. */
function repo(answers: Answers = []) {
  return FakeRun.fake([
    ...answers,
    ['git branch --show-current', { out: 'clutch/cl-123-docs\n' }],
    ['gh repo view --json defaultBranchRef', { out: 'main\n' }],
    ['gh repo view --json nameWithOwner', { out: 'eggdev/clutch\n' }],
    ['git status --porcelain', { out: '' }],
    ['git log --reverse --format=%s origin/main..HEAD', { out: 'docs: fix a typo\nchore: tidy\n' }],
    ['git show origin/main:clutch.yaml', { out: 'sprig:\n  land: medium\n' }],
    ['git rev-parse origin/main', [{ out: 'base000\n' }, { out: 'base111\n' }]],
    ['git rev-parse --path-format=absolute --git-common-dir', { out: `${commonDir}\n` }],
    ['git merge-tree', { out: 'tree000\n' }],
    ['git commit-tree', [{ out: 'draft00\n' }, { out: 'merged0\n' }, { out: 'merged1\n' }]],
    [
      'bun tools/clutch.ts risk',
      { out: JSON.stringify({ tier: 'low', files: [{ path: 'docs/a.md', tier: 'low' }] }) },
    ],
    ['git diff --name-only', { out: 'docs/a.md\n' }],
    ['git diff --name-status', { out: 'M\tdocs/a.md\n' }],
    [
      'git ls-remote --heads origin clutch/cl-123-docs',
      { out: 'h3ad\trefs/heads/clutch/cl-123-docs\n' },
    ],
  ]);
}

/** Runs land with fake logging and clock, keeping what it printed. */
async function landing(
  run: ReturnType<typeof repo>['run'],
  options: Parameters<typeof Land.land>[1] = {},
) {
  const printed: string[] = [];
  const deps: LandDeps = {
    log: (line) => printed.push(line),
    now: () => 1_000_000,
  };
  const code = await Land.land(run, options, deps);
  return { code, printed, text: printed.join('\n') };
}

test('land merges, checks, pushes the merge to main, deletes the branch and writes its record', async () => {
  const git = repo();
  const { code, text } = await landing(git.run);
  expect(code).toBe(0);
  const message = [
    'Land clutch/cl-123-docs: docs: fix a typo',
    '',
    'Sprig-Land: clutch/cl-123-docs',
    'Risk: low',
    'Issue: CL-123',
  ].join('\n');
  expect(git.calls).toContain(
    `git commit-tree tree000 -p base000 -p clutch/cl-123-docs -m ${message}`,
  );
  // The risk gate reads the draft merge, from the checkout of main.
  expect(git.calls).toContain('bun tools/clutch.ts risk --base base000 --head draft00 --json');
  const order = [
    'bun tools/clutch.ts risk',
    'git checkout --quiet --detach merged0',
    'mise exec -- bun run validate',
    `${push} --no-follow-tags origin merged0:refs/heads/main`,
    `${push} origin --delete clutch/cl-123-docs`,
    'git worktree remove --force',
  ].map((prefix) => git.calls.findIndex((call) => call.startsWith(prefix)));
  expect(order.every((at) => at >= 0)).toBe(true);
  expect(order.toSorted((a, b) => a - b)).toEqual(order);
  expect(git.calls.some((call) => call.includes('--force') && call.includes('push'))).toBe(false);
  const record = path.join(commonDir, 'sprig', 'landings', 'merged0.json');
  expect(JSON.parse(await readFile(record, 'utf-8'))).toEqual({
    sha: 'merged0',
    base: 'base000',
    branch: 'clutch/cl-123-docs',
    issue: 'CL-123',
    tier: 'low',
    checkSeconds: 0,
    landedAt: new Date(1_000_000).toISOString(),
  });
  expect(text).toContain('Deleted origin/clutch/cl-123-docs.');
  expect(text).toContain(
    `Landed clutch/cl-123-docs on main as merged0. The promoter verifies it, moves \`verified\`, then releases and deploys it. Record: ${record}`,
  );
});

test('--dry-run does every step but the push, and --issue names the issue', async () => {
  const git = repo();
  const { code, text } = await landing(git.run, { dryRun: true, issue: 'CL-9000' });
  expect(code).toBe(0);
  expect(
    git.calls.find((call) =>
      call.startsWith(
        'git commit-tree tree000 -p base000 -p clutch/cl-123-docs -m Land clutch/cl-123-docs: docs',
      ),
    ),
  ).toContain('Issue: CL-9000');
  expect(git.calls).toContain('mise exec -- bun run validate');
  expect(git.calls.some((call) => call.startsWith(push))).toBe(false);
  expect(text).toContain(
    'Dry run: merged0 passed every step. Without --dry-run, land pushes it to main.',
  );
  expect(git.calls.some((call) => call.startsWith('git worktree remove --force'))).toBe(true);
});

test('when main moves before the push, land merges again on the new tip, with no new checks', async () => {
  const moved = { ok: false, err: ' ! [rejected]        merged0 -> main (fetch first)\n' };
  const git = repo([[`${push} --no-follow-tags`, [moved, { ok: true }]]]);
  const { code, text } = await landing(git.run);
  expect(code).toBe(0);
  expect(text).toContain('origin/main moved. Merging again on the new tip.');
  expect(git.calls.findLast((call) => call.startsWith('git merge-tree'))).toBe(
    'git merge-tree --write-tree --name-only --no-messages base111 clutch/cl-123-docs',
  );
  expect(git.calls).toContain(`${push} --no-follow-tags origin merged1:refs/heads/main`);
  expect(git.calls.filter((call) => call === 'mise exec -- bun run validate')).toHaveLength(1);
  expect(text).toContain('as merged1.');
});

test('land gives up after 5 pushes to a main that keeps moving, and never force-pushes', async () => {
  const moved = { ok: false, err: ' ! [rejected]        merged0 -> main (non-fast-forward)\n' };
  const git = repo([[`${push} --no-follow-tags`, moved]]);
  await expect(landing(git.run)).rejects.toThrow(
    'origin/main moved 5 times while land pushed, so nothing landed. Run land again',
  );
  expect(git.calls.filter((call) => call.startsWith(`${push} --no-follow-tags`))).toHaveLength(5);
  expect(git.calls.some((call) => call.includes('--force') && call.startsWith(push))).toBe(false);
  expect(git.calls.some((call) => call.startsWith('git worktree remove --force'))).toBe(true);
});

test('land refuses a push that fails for another reason than a moved main', async () => {
  const git = repo([[`${push} --no-follow-tags`, { ok: false, err: 'GH013: rule violations' }]]);
  await expect(landing(git.run)).rejects.toThrow('The push to main failed: GH013');
});

/** Each case: the answers that make land refuse, and what the refusal says. */
const refusals: [string, Answers, string][] = [
  [
    'the default branch',
    [['git branch --show-current', { out: 'main\n' }]],
    'land runs from a task branch, not main.',
  ],
  ['a detached HEAD', [['git branch --show-current', { out: '\n' }]], 'HEAD is detached.'],
  [
    'a dirty checkout',
    [['git status --porcelain', { out: ' M docs/a.md\n?? .clutch/friction.jsonl\n' }]],
    'The checkout has changes that are not committed: docs/a.md.',
  ],
  [
    'a branch with nothing to land',
    [['git log --reverse', { out: '' }]],
    'clutch/cl-123-docs has no commits ahead of origin/main. Nothing to land.',
  ],
  [
    'sprig.land off',
    [['git show origin/main:clutch.yaml', { out: 'automerge:\n  mode: on\n' }]],
    'sprig.land is off in the clutch.yaml of main',
  ],
  [
    'a merge conflict',
    [['git merge-tree', { ok: false, out: 'tree000\ndocs/a.md\n' }]],
    'clutch/cl-123-docs does not merge cleanly into the default branch. Merge origin/<default> into clutch/cl-123-docs, resolve the conflicts, commit, and run land again.\n  docs/a.md',
  ],
  [
    'a tier above sprig.land',
    [
      [
        'bun tools/clutch.ts risk',
        {
          out: JSON.stringify({
            tier: 'one-way-door',
            files: [
              { path: 'docs/a.md', tier: 'low' },
              { path: '.clutch/risk.yaml', tier: 'one-way-door', pattern: '.clutch/risk.yaml' },
            ],
          }),
        },
      ],
    ],
    'The landing is risk/one-way-door, above sprig.land: medium. Open a PR with `bun run pr open` and merge it the normal way.\n  .clutch/risk.yaml  (.clutch/risk.yaml)',
  ],
  [
    'a medium change under sprig.land low',
    [
      ['git show origin/main:clutch.yaml', { out: 'sprig:\n  land: low\n' }],
      [
        'bun tools/clutch.ts risk',
        {
          out: JSON.stringify({ tier: 'medium', files: [{ path: 'tools/a.ts', tier: 'medium' }] }),
        },
      ],
    ],
    'The landing is risk/medium, above sprig.land: low.',
  ],
  [
    'a change a user can see',
    [['git diff --name-only', { out: 'apps/web/src/app.tsx\ndocs/a.md\n' }]],
    'The change is one a user can see, so it keeps the screens and direction gates of a PR. Open a PR with `bun run pr open` and merge it the normal way.\n  apps/web/src/app.tsx',
  ],
  [
    'a major changeset',
    [
      ['git diff --name-only', { out: '.changeset/big.md\n' }],
      ['git diff --no-color', { out: "+++ b/.changeset/big.md\n+'clutch': major\n" }],
    ],
    'The owner decides on this change. Open a PR with `bun run pr open` and merge it the normal way.\n- The change is major: the changeset .changeset/big.md names a major bump.',
  ],
  [
    'a breaking commit subject',
    [['git log --reverse', { out: 'feat!: drop the flag\n' }]],
    'The change is major: the commit "feat!: drop the flag" has "!" before the colon.',
  ],
  [
    'a contract break',
    [
      ['git diff --name-only', { out: 'contract.json\n' }],
      ['git show draft00:contract.json', { out: '{"breaks":["drop-v1-route"]}' }],
    ],
    '- The contract snapshot names the break drop-v1-route.',
  ],
  [
    'a deleted journey',
    [['git diff --name-status', { out: 'D\tfeatures/notes/journeys/add.pw.ts\n' }]],
    '- A journey gets weaker: features/notes/journeys/add.pw.ts: the PR deletes this journey.',
  ],
  [
    'a failed check',
    [['mise exec -- bun run validate', { ok: false }]],
    'mise exec -- bun run validate failed on the merged tree. Fix it on the branch, then run land again.',
  ],
  [
    'a custom check that fails',
    [
      [
        'git show origin/main:clutch.yaml',
        { out: 'sprig:\n  land: medium\n  check: [bun, run, lint]\n' },
      ],
      ['bun run lint', { ok: false }],
    ],
    'bun run lint failed on the merged tree.',
  ],
];

for (const [name, answers, says] of refusals) {
  test(`land refuses ${name}, and pushes nothing`, async () => {
    const git = repo(answers);
    const { code, text } = await landing(git.run);
    expect(code).toBe(1);
    expect(text).toContain('Not landed. ');
    expect(text).toContain(says);
    expect(git.calls.some((call) => call.startsWith(push))).toBe(false);
    // A temporary checkout, once made, is always removed.
    expect(git.calls.filter((call) => call.startsWith('git worktree add')).length).toBe(
      git.calls.filter((call) => call.startsWith('git worktree remove')).length,
    );
  });
}

test('the issue comes from the branch name, and the message carries the trailers', () => {
  expect(Land.issueOf('clutch/cl-123-docs')).toBe('CL-123');
  expect(Land.issueOf('shop/shop-1000-cart')).toBe('SHOP-1000');
  expect(Land.issueOf('clutch/sprig-land')).toBeUndefined();
  expect(Land.issueOf('t3/sprig-land-1')).toBeUndefined();
  expect(
    Land.landMessage({ branch: 'clutch/sprig-land', subject: 'feat: land', tier: 'medium' }),
  ).toBe('Land clutch/sprig-land: feat: land\n\nSprig-Land: clutch/sprig-land\nRisk: medium');
});

test('pr land runs land with its flags, and the usage names it', async () => {
  expect(Pr.usage).toContain('bun run pr land [--issue CL-123] [--dry-run]');
  const git = repo([['git branch --show-current', { out: 'main\n' }]]);
  const { log } = console;
  const printed: string[] = [];
  console.log = (line: string) => printed.push(line);
  try {
    expect(await Pr.runPr(['land', '--dry-run', '--issue', 'CL-1'], git.run)).toBe(1);
  } finally {
    console.log = log;
  }
  expect(printed).toEqual(['Not landed. land runs from a task branch, not main.']);
});
