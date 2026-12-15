import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';
import * as Status from '@tools/github/status';

const head170 = 'b924d28d357299b47f332fd6882223100f741985';
const headOld170 = 'ad839414e71e9450f483c7d73a5d3f76eb7e50df';

const check = (name: string, conclusion: string, status = 'COMPLETED') => ({
  __typename: 'CheckRun',
  name,
  status,
  conclusion,
  detailsUrl: `https://github.com/eggdev/clutch/actions/runs/1/job/${name.length}`,
});

/** A commit status, as local CI posts one for each check. */
const local = (context: string, state: string) => ({ __typename: 'StatusContext', context, state });

const view = (sha: string, rollup: object[]): Partial<Result> => ({
  out: JSON.stringify({
    number: 7,
    url: 'https://github.com/eggdev/clutch/pull/7',
    state: 'OPEN',
    headRefOid: sha,
    baseRefName: 'main',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    statusCheckRollup: rollup,
  }),
});

const rules: [string, Partial<Result>] = [
  'gh api repos/{owner}/{repo}/rules/branches/main',
  { out: '["validate"]' },
];

const comments = (...bodies: string[]) => FakeRun.commentsOf('7', ...bodies);

const green = (sha = head170) => view(sha, [local('validate', 'SUCCESS')]);

test('a green PR with passing required checks is ready', async () => {
  const gh = FakeRun.fake([['gh pr view 7', green()], rules, comments()]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status).toMatchObject({
    counts: { pass: 1, fail: 0, pending: 0 },
    ready: true,
  });
  expect(Status.renderStatus(status)).toContain('Ready to merge: yes');
});

test('a failed or pending local CI status counts like a check run', async () => {
  const gh = FakeRun.fake([
    ['gh api repos/{owner}/{repo}/rules/branches/main', { out: '["validate","build"]' }],
    ['gh pr view 7', view(head170, [local('validate', 'FAILURE'), local('build', 'PENDING')])],
    comments(),
  ]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status.counts).toEqual({ pass: 0, fail: 1, pending: 1 });
  expect(status.ready).toBe(false);
});

test('a check that runs only after the merge holds nothing, and status lists it as not required', async () => {
  const gh = FakeRun.fake([
    ['gh pr view 7', view(head170, [local('validate', 'SUCCESS'), local('journeys', 'PENDING')])],
    rules,
    comments(),
  ]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status.counts).toEqual({ pass: 1, fail: 0, pending: 0 });
  expect(status.ready).toBe(true);
  expect(Status.renderStatus(status)).toContain('Not required: journeys pending');
});

/** A PR 7 whose diff changes contract.json and whose snapshot names Note.title, with the owner's reviews `reviews`. */
const broken = (reviews: string) =>
  FakeRun.fake([
    ['gh pr view 7', view(head170, [check('validate', 'SUCCESS')])],
    rules,
    comments(),
    [
      'gh api --paginate repos/{owner}/{repo}/pulls/7/files',
      { out: JSON.stringify({ filename: 'contract.json', patch: '' }) },
    ],
    ['gh api repos/{owner}/{repo}/contents/contract.json', { out: '{"breaks":["Note.title"]}' }],
    ['gh api --paginate repos/{owner}/{repo}/pulls/7/reviews', { out: reviews }],
  ]);

test('a PR that names a contract break is not ready, and pr status names the break', async () => {
  const gh = broken('');
  const status = await Status.prStatus(gh.run, '7');
  expect(status).toMatchObject({ contractBreaks: ['Note.title'], ready: false });
  expect(Status.renderStatus(status)).toContain(
    'Contract breaks: Note.title. The owner agrees to a break.',
  );
  expect(gh.calls.find((call) => call.includes('/pulls/7/reviews'))).toContain(
    `select(.user.login == "${await FakeRun.repoOwner()}"`,
  );
});

test("the owner's approval of the head makes a PR with a contract break ready", async () => {
  const approved = broken(`APPROVED\t${head170}`);
  expect(await Status.prStatus(approved.run, '7')).toMatchObject({
    contractBreaks: ['Note.title'],
    ready: true,
  });
  const older = broken(`APPROVED\t${headOld170}`);
  expect(await Status.prStatus(older.run, '7')).toMatchObject({ ready: false });
});

test('a major change is not ready, and pr status names why', async () => {
  const gh = FakeRun.fake([
    ['gh pr view 7', view(head170, [check('validate', 'SUCCESS')])],
    rules,
    comments(),
    ['gh api repos/{owner}/{repo}/pulls/7 --jq .title', { out: 'feat!: drop the old flag\n' }],
    ['gh api --paginate repos/{owner}/{repo}/pulls/7/reviews', { out: '' }],
  ]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status).toMatchObject({ major: ['its title has "!" before the colon'], ready: false });
  expect(Status.renderStatus(status)).toContain(
    'Major change: its title has "!" before the colon. The owner signs off a major change.',
  );
});

const evidence = 'e'.repeat(40);
/** A `## Screens` section that shows the head, so only the direction can hold the PR. */
const shots = `## Screens\n\n<!-- clutch-screens head=${head170} evidence=${evidence} -->\n![x](https://github.com/eggdev/clutch/raw/${evidence}/x/a.png)`;

/** PR 7 at `head170` into main, reviewed, with `body`, the changed `files` and the `extra` answers. */
function withBody(
  body: string,
  more: string[] = [],
  extra: [string, Partial<Result>][] = [],
  screen = 'features/notes/web/notes-screen.ts',
) {
  const files = [screen, ...more]
    .map((filename) => JSON.stringify({ filename, patch: '+a' }))
    .join('\n');
  const pr = JSON.parse(green().out ?? '{}');
  return FakeRun.fake([
    ...extra,
    ['gh api --paginate repos/{owner}/{repo}/pulls/7/files', { out: files }],
    ['gh pr view 7', { out: JSON.stringify({ ...pr, body }) }],
    rules,
    comments(),
  ]);
}

test('a user-visible change is ready only with screens of its head or a reason, and status says which', async () => {
  const shown = `## Intent\n\nroutine: a copy fix\n\n## Screens\n\n<!-- clutch-screens head=${head170} evidence=${evidence} -->\n![home](https://github.com/eggdev/clutch/raw/${evidence}/x/notes/home-mobile-light.png)`;
  const missing = await Status.prStatus(withBody('## Intent\n\nroutine: a copy fix\n').run, '7');
  expect(missing.ready).toBe(false);
  expect(Status.renderStatus(missing)).toContain(
    'Screens: #7 changes files that a user can see (features/notes/web/notes-screen.ts), and its body has no screens.',
  );
  const ok = await Status.prStatus(withBody(shown).run, '7');
  expect(ok.ready).toBe(true);
  expect(Status.renderStatus(ok)).toContain('Screens: shown for this head (gate enforce)');
  expect(Status.renderStatus(ok)).toContain('Direction: routine (a copy fix) (gate enforce)');
  // A change with no visible effect needs no direction either.
  const none = await Status.prStatus(withBody('## Screens\n\nScreens: none (copy only)').run, '7');
  expect(none.ready).toBe(true);
  expect(Status.renderStatus(none)).toContain('Screens: none (copy only) (gate enforce)');
  expect(Status.renderStatus(none)).toContain(
    'Direction: none needed, no visible effect (gate enforce)',
  );
});

const record = 'docs/design/proposals/notes-list.md';
const recordText = (status: string, adopted: string) =>
  `---\ntitle: Notes\nstatus: ${status}\ndate: 2026-12-01\ndirections: [today, a, b]\nadopted: '${adopted}'\n---\n`;

test('a user-visible change is not ready until its Intent names a direction, and status says why', async () => {
  const status = await Status.prStatus(
    withBody(`## Intent

A change.

${shots}`).run,
    '7',
  );
  expect(status.ready).toBe(false);
  expect(status.proposals.refuse).toContain('its ## Intent section names no direction.');
  expect(Status.renderStatus(status)).toContain(
    'Direction: #7 changes files that a user can see (features/notes/web/notes-screen.ts), and its ## Intent section names no direction.',
  );
});

/** The answer of a read of the record at `ref`. */
const recordAt = (ref: string, answer: Partial<Result>): [string, Partial<Result>] => [
  `gh api repos/{owner}/{repo}/contents/${record}?ref=${ref}`,
  answer,
];
const missingFile = { ok: false, err: 'gh: Not Found (HTTP 404)' };

test('a build reads the cited record on the base branch, and at the head when the PR changes it', async () => {
  const body = `## Intent\n\nDesign: ${record} (adopted B)\n\n${shots}`;
  const onBase = recordAt('main', { out: recordText('adopted', 'b') });
  const adopted = await Status.prStatus(withBody(body, [], [onBase]).run, '7');
  expect(adopted.proposals).toMatchObject({ proposal: { file: record, letter: 'b' } });
  expect(adopted.proposals.refuse).toBeUndefined();
  expect(Status.renderStatus(adopted)).toContain(`Direction: ${record} (adopted B) (gate enforce)`);
  // The PR adopts B in its own diff: the base still says proposed, so it is refused.
  const selfAdopted = withBody(
    body,
    [record],
    [
      recordAt('main', { out: recordText('proposed', '') }),
      recordAt(head170, { out: recordText('adopted', 'b') }),
    ],
  );
  const refused = await Status.prStatus(selfAdopted.run, '7');
  expect(refused.ready).toBe(false);
  expect(refused.proposals.refuse).toContain('whose status is proposed on the base branch.');
  // The base has no such record.
  const missing = await Status.prStatus(
    withBody(body, [], [recordAt('main', missingFile)]).run,
    '7',
  );
  expect(missing.proposals.refuse).toContain(
    `it names ${record}, which does not exist on the base branch.`,
  );
  // A read that fails for another reason than a missing file stops the status.
  const failedRead = withBody(body, [], [recordAt('main', { ok: false, err: 'HTTP 502' })]);
  await expect(Status.prStatus(failedRead.run, '7')).rejects.toThrow('HTTP 502');
});

test('a proposal PR changes its record and only its prototype folder', async () => {
  const prototype = 'apps/web/src/proposals/notes-list.ts';
  const text = `${recordText('proposed', '')}`.replace('---\n', `---\nprototype: ${prototype}\n`);
  const answers = [recordAt('main', missingFile), recordAt(head170, { out: text })];
  const body = `## Intent\n\nProposal: ${record}\n\n${shots}`;
  const proposal = await Status.prStatus(withBody(body, [record], answers, prototype).run, '7');
  expect(proposal.proposals.refuse).toBeUndefined();
  const widened = await Status.prStatus(withBody(body, [record, prototype], answers).run, '7');
  expect(widened.proposals.refuse).toContain(
    'changes visible files outside its prototype folder apps/web/src/proposals/: features/notes/web/notes-screen.ts.',
  );
});
