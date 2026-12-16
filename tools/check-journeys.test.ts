import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as Catalog from '@repo/journeys/types/catalog';
import * as CheckJourneys from '@tools/check-journeys';
import * as Journeys from '@tools/journeys/journeys';
import { inRepo } from '@tools/testing/in-repo';

const header = (contract: string, core = '') => `/**
 * pay: A member pays.
 * Contract: ${contract}
 * Entry: home
 * Isolation and cleanup: disposable account
${core} */
`;
const body = `import { journey } from '@repo/journeys/testing/journey';
import { open, tap, button, outcome } from '@repo/journeys/testing/steps';
export const pay = journey('pays', [open('/'),
${['signed-up', 'signed-out', 'signed-in', 'session-kept', 'wrong-password-refused']
  .map((name) => `tap(button('Next')), outcome('${name}', { text: 'Done' }),`)
  .join('\n')}]);`;
const file = 'features/billing/journeys/pay.journey.ts';
const contract = JSON.stringify({
  records: [{ name: 'Invoice' }],
  commands: [{ name: 'billing/pay' }],
  loads: [{ name: 'billing/invoices' }],
  jobs: [{ name: 'billing/job' }],
});

for (const name of ['Invoice', 'billing/pay', 'billing/invoices', 'Invoice, billing/pay']) {
  test(`Contract resolves ${name} without duplicate flow registration`, async () => {
    expect(
      await inRepo(
        { [file]: header(name) + body, 'contract.json': contract },
        CheckJourneys.checkJourneys,
      ),
    ).toEqual([]);
  });
}
for (const name of ['docs/a.md', 'Unknown', 'billing/job', 'Invoice, Unknown']) {
  test(`Contract rejects ${name}`, async () => {
    const problems = await inRepo(
      { [file]: header(name) + body, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('names no record, command or load');
  });
}
test('a missing registry cannot validate a contract reference', async () => {
  expect(
    await inRepo({ [file]: header('Invoice') + body }, CheckJourneys.checkJourneys),
  ).toHaveLength(1);
});

test('missing required header fields fail', async () => {
  const problems = await inRepo({ [file]: body }, CheckJourneys.checkJourneys);
  expect(problems).toHaveLength(4);
});

test('legacy journey files are not discovered', async () => {
  expect(
    await inRepo(
      {
        'features/billing/journeys/old.pw.ts': '',
        'features/billing/journeys/old.maestro.yaml': '',
        [file]: header('Invoice') + body,
      },
      Journeys.journeys,
    ),
  ).toEqual([
    { id: 'pay', feature: 'billing', file, platform: 'web' },
    { id: 'pay', feature: 'billing', file, platform: 'native' },
  ]);
});

test('a dangling verification flow fails', async () => {
  const problems = await inRepo(
    {
      [Journeys.verificationFile]: JSON.stringify({
        flows: {
          old: { commands: [['bun', 'run', 'journey', 'old']] },
        },
      }),
    },
    CheckJourneys.checkJourneys,
  );
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain('does not exist');
});

test('each shipped platform needs a journey only when it has screens', async () => {
  const files = {
    'apps/web/package.json': JSON.stringify({
      dependencies: { react: '19.2.3', '@features/billing': '*' },
    }),
    'apps/native/package.json': JSON.stringify({
      dependencies: { 'react-native': '*', '@features/billing': '*' },
    }),
    'features/billing/web/pay.tsx': '',
    'features/billing/native/.gitkeep': '',
  };
  const problems = await inRepo(files, CheckJourneys.checkJourneys);
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain('no web journey');
  expect(
    await inRepo(
      { ...files, [file]: header('Invoice') + body, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    ),
  ).toEqual([]);
});

test('a shared core journey passes the source rules', async () => {
  expect(
    await inRepo(
      { [file]: header('Invoice', ' * Core: sign-in\n') + body, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    ),
  ).toEqual([]);
});
for (const [label, changed] of [
  [
    'missing outcomes',
    body.replace("outcome('signed-in', { text: 'Done' })", "outcome('unused', { text: 'Done' })"),
  ],
  ['deep link', body.replace("open('/')", "open('/billing')")],
  ['seed fixture', body.replace("tap(button('Next'))", "tool('seed', {})")],
  [
    'conditional outcome',
    body.replace(
      "outcome('signed-up', { text: 'Done' })",
      "false && outcome('signed-up', { text: 'Done' })",
    ),
  ],
  ['hidden script', `${body}\nfetch("/seed");`],
  ['external helper', body.replace('@repo/journeys/testing/steps', '@features/billing/helper')],
  ['idle outcome', body.replace("tap(button('Next')),", '')],
]) {
  test(`shared core rejects ${label}`, async () => {
    expect(
      await inRepo(
        { [file]: header('Invoice', ' * Core: sign-in\n') + changed, 'contract.json': contract },
        CheckJourneys.checkJourneys,
      ),
    ).not.toEqual([]);
  });
}

test('the core journey list matches the headings of the catalog', () => {
  const catalog = readFileSync(
    path.join(import.meta.dir, '../docs/contributing/journeys/core.md'),
    'utf-8',
  );
  expect([...catalog.matchAll(/^## .+ \(`([a-z-]+)`\)$/gmu)].map((match) => match[1])).toEqual([
    ...Catalog.coreJourneys,
  ]);
});

test('a script renamed to the shared suffix must use the shared runner', async () => {
  const problems = await inRepo(
    {
      [file]: `${header('Invoice')}import { test } from '@playwright/test';`,
      'contract.json': contract,
    },
    CheckJourneys.checkJourneys,
  );
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain('import journey');
});

test('a core journey may reopen the entry to prove its session survives', async () => {
  const reload = body.replace(
    "tap(button('Next')), outcome('session-kept'",
    "open('/'), outcome('session-kept'",
  );
  expect(
    await inRepo(
      { [file]: `${header('Invoice', ' * Core: sign-in\n')}${reload}`, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    ),
  ).toEqual([]);
});

test('a core title cannot run code before the first step', async () => {
  const script = body.replace("journey('pays'", "journey(fetch('/seed')");
  expect(
    await inRepo(
      { [file]: `${header('Invoice', ' * Core: sign-in\n')}${script}`, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    ),
  ).not.toEqual([]);
});

test('an import without an exported journey call proves no feature coverage', async () => {
  const imported = "import { journey } from '@repo/journeys/testing/journey';";
  expect(
    await inRepo(
      { [file]: `${header('Invoice')}${imported}`, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    ),
  ).toHaveLength(1);
  const alias = body
    .replaceAll('journey(', 'declareJourney(')
    .replace('{ journey }', '{ journey as declareJourney }');
  expect(
    await inRepo(
      { [file]: `${header('Invoice')}${alias}`, 'contract.json': contract },
      CheckJourneys.checkJourneys,
    ),
  ).toEqual([]);
});

for (const name of Catalog.coreJourneys) {
  test(`${name} template declares shared steps with valid contract references`, async () => {
    const template = readFileSync(
      path.join(
        import.meta.dir,
        `../.agents/skills/setup-verification/references/core-journeys/${name}.md`,
      ),
      'utf-8',
    );
    const source = (template.split('```ts\n')[1]?.split('```')[0] ?? '').replace(
      '<name from contract.json>',
      'Invoice',
    );
    expect(template).not.toMatch(/\.pw\.ts|\.maestro\.yaml/u);
    expect(
      await inRepo(
        { [`features/account/journeys/${name}.journey.ts`]: source, 'contract.json': contract },
        CheckJourneys.checkJourneys,
      ),
    ).toEqual([]);
  });
}

test('UI-only journeys explicitly opt out of registry references', async () => {
  expect(
    await inRepo({ [file]: header('none (UI only)') + body }, CheckJourneys.checkJourneys),
  ).toEqual([]);
  expect(
    await inRepo({ [file]: header('none (UI only), Unknown') + body }, CheckJourneys.checkJourneys),
  ).not.toEqual([]);
});

test('core passwordless sign-in accepts runtime email and inbox actions', async () => {
  const passwordless = body
    .replace('open, tap, button, outcome', 'open, tap, button, outcome, email, inboxCode, field')
    .replace(
      "tap(button('Next')), outcome('signed-up'",
      "email(field('Email')), tap(button('Next')), inboxCode(field('Code')), outcome('signed-up'",
    );
  expect(
    await inRepo(
      { [file]: header('none (UI only)', ' * Core: sign-in\n') + passwordless },
      CheckJourneys.checkJourneys,
    ),
  ).toEqual([]);
});

for (const [imports, aliases, action] of [
  ['tool', '', 'tool(command, {})'],
  ['tool as invoke', '', 'invoke(command, {})'],
  ['tool as invoke, webOnly, onSecond', '', "webOnly(onSecond(invoke(command, {})), 'web only')"],
  ['holds as poolHolds, webOnly', '', "webOnly(poolHolds(record, 'title', []), 'pool')"],
  ['serverHolds as server', '', "server(load, 'id', 'title', [])"],
  ['tool as invoke', 'const alias = invoke; const another = alias;', 'another(command, {})'],
]) {
  test(`UI-only rejects contract step ${action}`, async () => {
    const source = `import { journey } from '@repo/journeys/testing/journey';
import { open, ${imports} } from '@repo/journeys/testing/steps';
${aliases}
export const pay = journey('pays', [open('/'), ${action}]);`;
    const problems = await inRepo(
      { [file]: header('none (UI only)') + source },
      CheckJourneys.checkJourneys,
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('cannot use tool, holds or serverHolds');
    expect(
      await inRepo(
        { [file]: header('Invoice') + source, 'contract.json': contract },
        CheckJourneys.checkJourneys,
      ),
    ).toEqual([]);
  });
}

test('UI-only rejects a namespaced contract step inside a wrapper', async () => {
  const source = `import { journey } from '@repo/journeys/testing/journey';
import * as steps from '@repo/journeys/testing/steps';
export const pay = journey('pays', [steps.open('/'), steps.webOnly(steps.tool(command, {}), 'web')]);`;
  expect(
    await inRepo({ [file]: header('none (UI only)') + source }, CheckJourneys.checkJourneys),
  ).toHaveLength(1);
});
