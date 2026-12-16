import { expect, test } from 'bun:test';

import * as CheckPrimitives from '@tools/check-primitives';
import { inRepo } from '@tools/testing/in-repo';

const file = 'docs/contributing/architecture/primitives.yaml';

const valid = `
version: 1
groups:
  - id: platform
    name: Platform
primitives:
  - id: billing
    group: platform
    name: Billing
    kind: package
    summary: Charges a team for its plan.
    code: [packages/billing/]
    docs: [docs/billing.md]
    vendors:
      - vendor: Stripe
        imports: ^stripe(?:/|$)
  - id: web
    group: platform
    name: Web app
    kind: app
    summary: The browser app.
    code: [apps/web/]
    docs: []
languages:
  - imports: ^drizzle-orm(?:/|$)
    where: the billing service
    primitives: [billing]
invariants:
  - id: paid-plans
    summary: A team pays before it uses a paid feature.
    docs: [docs/intent.md#hard-invariants]
    journey: pay-first
`;

const projects = {
  'features/billing/journeys/pay-first.journey.ts': '',
  'packages/billing/package.json': '{}',
  'apps/web/package.json': '{}',
  'apps/notes/README.md': '',
  'docs/billing.md': '',
  'docs/intent.md': '',
};

test('a registry with known groups, real paths and an owner for each Nx project passes', async () => {
  expect(await inRepo({ ...projects, [file]: valid }, CheckPrimitives.checkPrimitives)).toEqual([]);
});

test('the check names each broken entry with its fix', async () => {
  const broken = `
version: 1
groups:
  - id: platform
    name: Platform
primitives:
  - id: billing
    group: platform
    name: Billing
    kind: feature
    summary: |
      Charges a team.
      Sends invoices.
    code: [packages/billing/, packages/gone/]
    docs: [docs/missing.md]
    vendors:
      - vendor: Stripe
        imports: ^stripe(?:/|$)
  - id: billing
    group: money
    name: Billing again
    kind: widget
    summary: ${'x'.repeat(121)}
    code: [packages/billing/]
    docs: []
languages:
  - imports: ^drizzle-orm(?:/|$)
    where: the storage service
    primitives: [storage]
invariants:
  - id: paid-plans
    summary: A team pays before it uses a paid feature.
    docs: []
    journey: pay-first
exceptions:
  - rule: vendor-owner
    file: legacy\\.ts$
    imports: ^stripe$
    reason: ' '
`;
  expect(await inRepo({ ...projects, [file]: broken }, CheckPrimitives.checkPrimitives)).toEqual([
    `${file} exceptions[0]: \`reason\` must say why the import cannot move behind a boundary. See docs/contributing/import-boundaries.md#exceptions.`,
    `${file}: primitive \`billing\` appears more than once. Give each entry its own id.`,
    `${file}: primitive \`billing\` has a \`summary\` over one line. Keep one line, and move the detail into its docs.`,
    `${file}: primitive \`billing\` names \`packages/gone/\`, which does not exist. Fix the path, or remove it.`,
    `${file}: primitive \`billing\` names \`docs/missing.md\`, which does not exist. Fix the path, or remove it.`,
    `${file}: primitive \`billing\` lists vendors, but only a package owns a vendor. Move each vendor into a package.`,
    `${file}: primitive \`billing\` names the unknown group \`money\`. Add it under \`groups\`, or use one there.`,
    `${file}: primitive \`billing\` has the kind \`widget\`. Use one of package, feature, app, tool.`,
    `${file}: primitive \`billing\` has a \`summary\` of 121 characters. Keep it at 120 or less, and move the detail into its docs.`,
    `${file}: languages[0] names the unknown primitive \`storage\`. Use an id under \`primitives\`.`,
    `${file}: invariant \`paid-plans\` has no \`docs\`. Link the page that states it, such as docs/contributing/project-intent.md#hard-invariants.`,
    `${file}: no primitive owns the Nx project \`apps/web/\`. Add a primitive with \`apps/web/\` in its \`code\`.`,
  ]);
});

test('the old `layers` key fails with the rename', async () => {
  const old = valid.replace(/^languages:$/mu, 'layers:');
  expect(await inRepo({ ...projects, [file]: old }, CheckPrimitives.checkPrimitives)).toEqual([
    `${file}: \`layers\` is the old name of \`languages\`. Rename the key. In Effect code, "Layer" means an Effect Layer only.`,
  ]);
});

test('a project with no registry has nothing to check', async () => {
  expect(await inRepo(projects, CheckPrimitives.checkPrimitives)).toEqual([]);
});

/** The valid registry with the `paid-plans` invariant's journey line replaced. */
const withJourney = (line: string) => valid.replace('    journey: pay-first\n', line);

const ratchets = (counts: Record<string, number>) =>
  JSON.stringify({
    schemaVersion: 1,
    ratchets: {
      'invariants-without-journey': {
        command: 'bun tools/check-primitives.ts --count',
        files: file,
        counts,
      },
    },
  });

test('an invariant with no journey fails, and the message names the invariant', async () => {
  expect(
    await inRepo({ ...projects, [file]: withJourney('') }, CheckPrimitives.checkPrimitives),
  ).toEqual([
    `${file}: invariant \`paid-plans\` has no \`journey\`. Name the journey that proves it, or write \`journey: not-written\` until that journey exists.`,
  ]);
});

test('an invariant that names a journey with no file fails', async () => {
  expect(
    await inRepo(
      { ...projects, [file]: withJourney('    journey: pay-later\n') },
      CheckPrimitives.checkPrimitives,
    ),
  ).toEqual([
    `${file}: invariant \`paid-plans\` names the journey \`pay-later\`, which does not exist. Name the id of a journey in features/<feature>/journeys/, or write \`journey: not-written\`.`,
  ]);
});

test('only the shared journey format counts as written', async () => {
  const { 'features/billing/journeys/pay-first.journey.ts': _web, ...rest } = projects;
  for (const name of ['pay-first.maestro.yaml', 'pay-first.pw.ts']) {
    const files = { ...rest, [file]: valid, [`features/billing/journeys/${name}`]: '' };
    expect(await inRepo(files, CheckPrimitives.checkPrimitives)).not.toEqual([]);
  }
});

test('an invariant whose journey is not written passes, and the ratchet counts it', async () => {
  const files = {
    ...projects,
    [file]: withJourney('    journey: not-written\n'),
    '.clutch/ratchets.json': ratchets({ [file]: 1 }),
  };
  expect(await inRepo(files, CheckPrimitives.checkPrimitives)).toEqual([]);
  expect(await inRepo(files, CheckPrimitives.journeyCount)).toEqual([`${file}:1`]);
});

test('the count is 0, and prints nothing, when each invariant names its journey', async () => {
  expect(await inRepo({ ...projects, [file]: valid }, CheckPrimitives.journeyCount)).toEqual([]);
});

test('an invariant with no journey yet needs the ratchet that holds the count', async () => {
  const files = { ...projects, [file]: withJourney('    journey: not-written\n') };
  expect(await inRepo(files, CheckPrimitives.checkPrimitives)).toEqual([
    `${file}: \`invariants\` has 1 entry with \`journey: not-written\`, and .clutch/ratchets.json has no \`invariants-without-journey\` ratchet to hold that count. Add it: mise exec -- bun run clutch ratchet add invariants-without-journey --command 'bun tools/check-primitives.ts --count' --files ${file}`,
  ]);
});

test('the count of invariants with no journey cannot rise above the ratchet', async () => {
  const second = `
  - id: export-data
    summary: A team can always export its data.
    docs: [docs/intent.md#hard-invariants]
    journey: not-written
`;
  const files = {
    ...projects,
    [file]: `${withJourney('    journey: not-written\n')}${second}`,
    '.clutch/ratchets.json': ratchets({ [file]: 1 }),
  };
  expect(await inRepo(files, CheckPrimitives.journeyCount)).toEqual([`${file}:2`]);
  expect(await inRepo(files, CheckPrimitives.checkPrimitives)).toEqual([
    `${file}: \`invariants\` has 2 entries with \`journey: not-written\`, but the \`invariants-without-journey\` ratchet allows 1. The count only goes down. Write the journey of each new invariant first.`,
  ]);
});
