import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import * as WeakerJourneys from '@tools/github/weaker-journeys';

const file = 'features/billing/journeys/pay.pw.ts';
const base = `await click('Pay');
await outcome('paid', { url: '/done', text: 'Thanks' });
await expect(total).toHaveText('5');`;

test('a renamed button with the same outcomes is not weaker', () => {
  expect(WeakerJourneys.weakerJourney(file, base, base.replace("'Pay'", "'Pay now'"))).toEqual([]);
});

test('formatting an outcome does not change what it expects', () => {
  const head = base.replace(
    "{ url: '/done', text: 'Thanks' }",
    "{\n  url: '/done',\n  text: 'Thanks',\n}",
  );
  expect(WeakerJourneys.weakerJourney(file, base, head)).toEqual([]);
});

test('a removed outcome is weaker', () => {
  const head = base.replace("await outcome('paid', { url: '/done', text: 'Thanks' });\n", '');
  expect(WeakerJourneys.weakerJourney(file, base, head)).toEqual([
    `${file}: it no longer proves the outcome \`paid\`.`,
    `${file}: its assertions fall from 2 to 1.`,
  ]);
});

test('a changed expected result is weaker, at the same count of assertions', () => {
  expect(WeakerJourneys.weakerJourney(file, base, base.replace("'Thanks'", "'T'"))).toEqual([
    `${file}: it changes what the outcome \`paid\` expects.`,
  ]);
});

test('a removed assertion is weaker', () => {
  expect(
    WeakerJourneys.weakerJourney(
      file,
      base,
      base.replace("await expect(total).toHaveText('5');", ''),
    ),
  ).toEqual([`${file}: its assertions fall from 2 to 1.`]);
});

test('a native journey keeps its labelled outcomes and its assertions', () => {
  const flow = 'features/a/journeys/b.maestro.yaml';
  const old =
    '- assertVisible: x\n  label: outcome signed-up\n- assertVisible: y\n  label: outcome paid\n';
  expect(WeakerJourneys.weakerJourney(flow, old, old)).toEqual([]);
  expect(
    WeakerJourneys.weakerJourney(flow, old, '- assertVisible: x\n  label: outcome signed-up\n'),
  ).toEqual([
    `${flow}: it no longer proves the outcome \`paid\`.`,
    `${flow}: its assertions fall from 2 to 1.`,
  ]);
});

test('a raised or removed budget is weaker, and a stricter one is not', () => {
  const old = 'budgets:\n  layoutShift: 0.01\n  clicks:\n    sign-up: 3\n';
  expect(WeakerJourneys.weakerBudgets(old, old.replace('sign-up: 3', 'sign-up: 2'))).toEqual([]);
  expect(WeakerJourneys.weakerBudgets(old, old.replace('sign-up: 3', 'sign-up: 4'))).toEqual([
    'clutch.yaml: the budget `budgets.clicks.sign-up` rises from 3 to 4.',
  ]);
  expect(WeakerJourneys.weakerBudgets(old, 'budgets:\n  clicks:\n    sign-up: 3\n')).toEqual([
    'clutch.yaml: the budget `budgets.layoutShift` is gone.',
  ]);
});

test('the PR compares with its merge base, and a deleted journey holds', async () => {
  const gh = FakeRun.fake([
    ['git merge-base', { out: 'b4se\n' }],
    [
      'git diff --name-status',
      { out: `D\t${file}\nA\tfeatures/x/journeys/new.pw.ts\nM\tapps/web/a.ts\n` },
    ],
  ]);
  expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
    `${file}: the PR deletes this journey.`,
  ]);
  expect(gh.calls.some((call) => call.includes('merge-base origin/main h3ad'))).toBe(true);
});

test('a renamed journey is compared with its old copy', async () => {
  const moved = 'features/billing/journeys/checkout.pw.ts';
  const gh = FakeRun.fake([
    ['git merge-base', { out: 'b4se\n' }],
    ['git diff --name-status', { out: `R100\t${file}\t${moved}\n` }],
    [`git show b4se:${file}`, { out: base }],
    [`git show h3ad:${moved}`, { out: base.replace("'Thanks'", "'T'") }],
  ]);
  expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
    `${moved}: it changes what the outcome \`paid\` expects.`,
  ]);
});

const ci = (uses: string, run: string) =>
  `jobs:\n  journeys:\n    steps:\n      - uses: ${uses}\n      - run: ${run}\n`;

test('a changed command in the journeys job holds, and a pinned action does not', () => {
  expect(WeakerJourneys.weakerCi(ci('a@1', 'bun x --all'), ci('a@2', 'bun x --all'))).toEqual([]);
  expect(WeakerJourneys.weakerCi(ci('a@1', 'bun x --all'), ci('a@1', 'true'))).toEqual([
    '.github/workflows/ci.yml: the PR changes the commands of the journeys job.',
  ]);
});

test('a changed coreJourneys decision holds, and a new one does not', () => {
  const old = 'coreJourneys:\n  sign-up: yes\n';
  expect(WeakerJourneys.weakerCore(old, `${old}  billing: yes\n`)).toEqual([]);
  expect(WeakerJourneys.weakerCore(old, 'coreJourneys:\n  sign-up: n/a\n')).toEqual([
    'clutch.yaml: the PR changes the coreJourneys decision for `sign-up`.',
  ]);
});

test('a removed screen or route holds, and a renamed one does not', async () => {
  const gh = FakeRun.fake([
    ['git merge-base', { out: 'b4se\n' }],
    [
      'git diff --name-status',
      {
        out: 'D\tfeatures/a/screens/x.tsx\nD\tapps/web/app/pay.tsx\nD\tapps/web/app/_layout.tsx\nR100\tfeatures/a/screens/y.tsx\tfeatures/a/screens/z.tsx\n',
      },
    ],
  ]);
  expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
    'features/a/screens/x.tsx: the PR removes this screen, with no rename.',
    "apps/web/app/pay.tsx: the PR removes this file of the app's routes, with no rename.",
  ]);
});

test('a change to the journey kit holds', async () => {
  const gh = FakeRun.fake([
    ['git merge-base', { out: 'b4se\n' }],
    [
      'git diff --name-status',
      { out: 'M\tpackages/journeys/testing/outcome.ts\nA\ttools/journeys/x.ts\nM\tapps/a.ts\n' },
    ],
  ]);
  expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
    'packages/journeys/testing/outcome.ts: the PR changes the journey kit that proves every journey.',
    'tools/journeys/x.ts: the PR changes the journey kit that proves every journey.',
  ]);
});

const notes = 'features/notes/journeys/notes-sync.journey.ts';
/** A data journey in the shape of the template's notes-sync, kept here so a project can replace its notes. */
const steps = `import { journey } from '@repo/journeys/testing/journey';
import { accessible, button, fieldWith, heading, holds, offline, onSecond, open, see, serverHolds, settled, tap, tool, webOnly } from '@repo/journeys/testing/steps';
import { createNote, noteRecord, notesOf } from '@repo/notes/contract/notes';

const oneDevice = 'a native run has one device';
const axe = 'axe reads a web page';
const poolOfThePage = 'the runner reads the pool from the IndexedDB of the page';
const noteTitle = 'Note title';
const renamed = 'Journey note renamed';
const offlineTitle = 'Journey note offline';
const agent = 'Agent note';

export const notesSync = journey('a note syncs to another device, also after an offline rename', [
  open('/'),
  see(button('Open notes')),
  open('/'),
  see(button('Open notes')),
  webOnly(accessible('home'), axe),
  tap(button('Open notes')),
  see(heading('General', 1)),
  webOnly(onSecond(see(heading('General', 1))), oneDevice),
  tap(button('Add')),
  see(fieldWith(noteTitle, renamed)),
  offline(true),
  tool(createNote, { spaceId: 'general', title: agent }),
  see(fieldWith(noteTitle, agent)),
  serverHolds(notesOf, 'general', 'title', [agent, offlineTitle]),
  webOnly(onSecond(see(fieldWith(noteTitle, agent))), oneDevice),
  webOnly(settled(), poolOfThePage),
  webOnly(holds(noteRecord, 'title', [agent, offlineTitle]), poolOfThePage),
]);
`;

test('the same steps of a data journey are not weaker', () => {
  expect(WeakerJourneys.weakerJourney(notes, steps, steps)).toEqual([]);
});

test('a deleted see step of a data journey is weaker, and the reason names the journey', () => {
  const head = steps.replace("  see(heading('General', 1)),\n", '');
  expect(head).not.toBe(steps);
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([
    `${notes}: it loses the step \`see(heading('General', 1))\`.`,
  ]);
});

test('one of two equal see steps is still a lost step', () => {
  const head = steps.replace("  see(button('Open notes')),\n", '');
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([
    `${notes}: it loses the step \`see(button('Open notes'))\`.`,
  ]);
});

test('a proving step that expects something else is weaker', () => {
  const head = steps.replace(
    "serverHolds(notesOf, 'general', 'title', [agent, offlineTitle])",
    "serverHolds(notesOf, 'general', 'title', [agent])",
  );
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([
    `${notes}: it loses the step \`serverHolds(notesOf, 'general', 'title', [agent, offlineTitle])\`.`,
  ]);
});

test('a changed string constant changes each step that uses it', () => {
  const head = steps.replace("const agent = 'Agent note';", "const agent = 'A';");
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([
    `${notes}: it loses the step \`tool(createNote, { spaceId: 'general', title: agent })\`.`,
    `${notes}: it loses the step \`see(fieldWith(noteTitle, agent))\`.`,
    `${notes}: it loses the step \`serverHolds(notesOf, 'general', 'title', [agent, offlineTitle])\`.`,
    `${notes}: it loses the step \`onSecond(see(fieldWith(noteTitle, agent)))\`.`,
    `${notes}: it loses the step \`holds(noteRecord, 'title', [agent, offlineTitle])\`.`,
  ]);
});

test('a step that moves into webOnly is weaker', () => {
  const head = steps.replace(
    '  see(fieldWith(noteTitle, renamed)),\n',
    "  webOnly(see(fieldWith(noteTitle, renamed)), 'no device'),\n",
  );
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([
    `${notes}: the step \`see(fieldWith(noteTitle, renamed))\` moves into \`webOnly\`, so the native run no longer proves it.`,
  ]);
});

test('a new label in a tap step, new formatting or a new webOnly reason is not weaker', () => {
  const head = steps
    .replace("tap(button('Add'))", "tap(button('Add note'))")
    .replace("see(heading('General', 1))", 'see(heading("General", 1,))')
    .replace("const axe = 'axe reads a web page';", "const axe = 'axe needs a page';");
  expect(head).not.toBe(steps);
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([]);
});

test('a deleted offline step is weaker, since the journey then proves less', () => {
  const head = steps.replace('  offline(true),\n', '');
  expect(head).not.toBe(steps);
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([
    `${notes}: it loses the step \`offline(true)\`.`,
  ]);
});

test('a step of a kind that the check does not know is compared', () => {
  const before = "journey('a', [later('x'), see(button('A'))]);";
  const after = "journey('a', [see(button('A'))]);";
  expect(WeakerJourneys.weakerJourney(notes, before, after)).toEqual([
    `${notes}: it loses the step \`later('x')\`.`,
  ]);
});

test('a deleted tap step is not compared, since its next see step then fails', () => {
  const head = steps.replace("  tap(button('Add')),\n", '');
  expect(head).not.toBe(steps);
  expect(WeakerJourneys.weakerJourney(notes, steps, head)).toEqual([]);
});

test('a deleted data journey holds, and one moved to another form is not compared', async () => {
  const gh = FakeRun.fake([
    ['git merge-base', { out: 'b4se\n' }],
    [
      'git diff --name-status',
      { out: `D\t${notes}\nR060\tfeatures/a/journeys/b.pw.ts\tfeatures/a/journeys/b.journey.ts\n` },
    ],
  ]);
  expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
    `${notes}: the PR deletes this journey.`,
    'features/a/journeys/b.journey.ts: the PR moves the journey features/a/journeys/b.pw.ts to another form, so no check compares them.',
  ]);
});

test('a changed data journey is compared with its base copy', async () => {
  const gh = FakeRun.fake([
    ['git merge-base', { out: 'b4se\n' }],
    ['git diff --name-status', { out: `M\t${notes}\n` }],
    [`git show b4se:${notes}`, { out: steps }],
    [
      `git show h3ad:${notes}`,
      {
        out: steps
          .replace('  settled(),\n', '')
          .replace('webOnly(settled(), poolOfThePage),\n', ''),
      },
    ],
  ]);
  expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
    `${notes}: it loses the step \`settled()\`.`,
  ]);
});

test("replacing the template's starter holds only a change to the journey kit, and only on its root commit", async () => {
  const diff = `D\t${notes}\nD\tfeatures/notes/screens/notes.tsx\nM\tclutch.yaml\nM\ttools/journeys/x.ts\n`;
  const answers = (root: boolean, manifest: boolean): Parameters<typeof FakeRun.fake>[0] => [
    ['git merge-base', { out: 'b4se\n' }],
    ['git diff --name-status', { out: diff }],
    ['git rev-parse --is-shallow-repository', { out: 'false\n' }],
    ['git rev-parse --verify --quiet b4se^{commit}', { out: 'b4se\n' }],
    ['git rev-list --max-parents=0 b4se', { out: root ? 'b4se\n' : 'r00t\n' }],
    ['git show b4se:KICKOFF.md', { out: '# Kickoff\n' }],
    ['git show b4se:.template-install/manifest.json', manifest ? { out: '{}' } : { ok: false }],
    ['git show b4se:clutch.yaml', { out: 'budgets:\n  clicks: 3\n' }],
    ['git show h3ad:clutch.yaml', { out: 'project: shop\n' }],
  ];
  const kit = 'tools/journeys/x.ts: the PR changes the journey kit that proves every journey.';
  const copy = FakeRun.fake(answers(true, false));
  expect(await WeakerJourneys.weakerJourneys(copy.run, 'main', 'h3ad')).toEqual([kit]);
  // A base with a parent and KICKOFF.md: a product that added it back, an installed project that
  // lost its manifest, or Clutch and its forks. A root commit with a manifest. Each keeps every hold.
  for (const gh of [FakeRun.fake(answers(false, false)), FakeRun.fake(answers(true, true))]) {
    expect(await WeakerJourneys.weakerJourneys(gh.run, 'main', 'h3ad')).toEqual([
      `${notes}: the PR deletes this journey.`,
      'features/notes/screens/notes.tsx: the PR removes this screen, with no rename.',
      'clutch.yaml: the budget `budgets.clicks` is gone.',
      kit,
    ]);
  }
});
