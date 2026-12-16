import { expect, test } from 'bun:test';
import { symlink } from 'node:fs/promises';
import path from 'node:path';

import * as CheckContract from '@tools/check-contract';
import * as CheckDb from '@tools/check-db';
import * as CheckJourneys from '@tools/check-journeys';
import { checkStructure } from '@tools/check-structure';
import * as GeneratorTs from '@tools/generators/command/generator.ts';
import * as FeatureGeneratorTs from '@tools/generators/feature/generator.ts';
import * as JobGeneratorTs from '@tools/generators/job/generator.ts';
import * as PackageGeneratorTs from '@tools/generators/package/generator.ts';
import * as RecordGeneratorTs from '@tools/generators/record/generator.ts';
import * as Workspace from '@tools/generators/testing/workspace';

test('a package, a command and a feature pass lint, the structure check and the typecheck', async () => {
  const tree = await Workspace.workspace();
  PackageGeneratorTs.addPackage(tree, {
    name: 'billing',
    sections: 'contract,commands,repo,jobs,runtime,ui,testing',
    record: 'invoice',
    group: 'org',
  });
  GeneratorTs.addCommand(tree, {
    package: 'billing',
    name: 'archive-invoice',
    record: 'invoice',
    waits: 'server',
    access: 'group',
  });
  GeneratorTs.addCommand(tree, {
    package: 'billing',
    name: 'open-invoice',
    record: 'invoice',
    waits: 'local',
    access: 'organization',
  });
  JobGeneratorTs.addJob(tree, { package: 'billing', name: 'send-invoice' });
  FeatureGeneratorTs.addFeature(tree, { name: 'billing' });
  const contract = tree.read('packages/billing/contract/billing.ts', 'utf-8') ?? '';
  expect(contract).toContain(
    "export const archiveInvoice = CommandContract.command('billing/archive-invoice', {\n  input: { id: 'string', at: 'now' },\n  waits: 'server',\n  access: 'group',\n  refuses: [],\n  tool: 'none',\n});",
  );
  expect(contract).toContain('records: [invoiceRecord],');
  expect(contract).toContain('commands: [archiveInvoice, openInvoice],');
  expect(contract).toContain("import * as CommandContract from '@repo/sync/contract/command';");
  expect(tree.exists('packages/billing/commands/archive-invoice.server.ts')).toBe(true);
  expect(tree.exists('packages/billing/commands/archive-invoice.ts')).toBe(false);
  expect(tree.exists('packages/billing/commands/open-invoice.ts')).toBe(true);
  expect(tree.read('packages/billing/commands/archive-invoice.server.ts', 'utf-8')).toContain(
    'group: () => Effect.succeed(null),',
  );
  expect(tree.read('packages/billing/commands/open-invoice.server.ts', 'utf-8')).not.toContain(
    'group:',
  );
  expect(tree.read('packages/billing/commands/open-invoice.ts', 'utf-8')).toContain(
    'export const openInvoiceLocal = CommandContract.localChange(Contract.openInvoice, (draft, input) => {',
  );
  expect(contract).toContain(
    "export const sendInvoiceJob = job('billing/send-invoice', { payload: {} });",
  );
  expect(contract).toContain('jobs: [sendInvoiceJob],');
  expect(tree.read('packages/billing/jobs/send-invoice.ts', 'utf-8')).toContain(
    'export const sendInvoice = Jobs.defineJob(Contract.sendInvoiceJob, () => Effect.void);',
  );
  // The runtime files list the package. The sync generator writes each app's list, so no app file changes here.
  expect(tree.read('packages/billing/runtime/client.ts', 'utf-8')).toContain(
    'export const billingClient = Define.clientPackage(Contract.billingContract, [openInvoiceLocal]);',
  );
  // Each package with a contract proves its claims, so check-contract passes on a new package.
  expect(tree.read('packages/billing/runtime/contract-claims.test.ts', 'utf-8')).toContain(
    'proveClaims(billingClient)',
  );
  const server = tree.read('packages/billing/runtime/server.server.ts', 'utf-8') ?? '';
  expect(server).toContain(
    'export const billingServer = ServerPackage.serverPackage(Contract.billingContract, {\n  changes: [archiveInvoiceServer, openInvoiceServer],\n  jobs: [sendInvoice],\n  routes: [],\n  migrate: migrateBilling,\n});',
  );
  expect(tree.listChanges().map((change) => change.path)).not.toContain('apps/api/src/packages.ts');
  expect(tree.listChanges().map((change) => change.path)).not.toContain('apps/web/lib/packages.ts');
  expect(tree.read('packages/billing/repo/schema.ts', 'utf-8')).toContain(
    'export const InvoiceDbRow = Schema.Struct({',
  );
  expect(tree.exists('packages/billing/repo/invoice.test.ts')).toBe(true);
  expect(tree.children('packages/billing/repo/migrations').toSorted()).toEqual([
    '.gitkeep',
    '0001_invoice.sql',
  ]);
  expect(tree.read('packages/application/ui/routes.ts', 'utf-8')).toContain(
    "Billing: Route.make('/billing')",
  );
  for (const platform of ['web', 'native']) {
    expect(tree.exists(`apps/${platform}/src/routes.ts`)).toBe(false);
    const screen = tree.read(`features/billing/${platform}/billing-screen.ts`, 'utf-8');
    expect(screen).toContain('...BillingModel.billingLogic');
    expect(screen).toContain('Workspace.collection(h,');
    expect(screen).toContain("title: 'Billing'");
    expect(screen).toContain('emptyState(h,');
    expect(screen).toContain('Workspace.row(h,');
    expect(screen).toContain('Workspace.detail(h,');
    expect(screen).toContain('textField(h,');
    expect(screen).not.toContain('Morning handoff');
  }
  expect(tree.read('apps/web/src/app.ts', 'utf-8')).toContain(
    "import('@features/billing/web/billing-screen')",
  );
  // The lazy screen holds its space while its code loads, with no loading text.
  const webApp = tree.read('apps/web/src/app.ts', 'utf-8') ?? '';
  expect(webApp).toContain("import { skeleton } from '@repo/design-system/ui/web/skeleton';");
  expect(webApp).toContain('fallback: () => skeleton(h, { height: 96 })');
  expect(webApp).not.toContain("'Loading…'");
  expect(tree.read('apps/native/src/app.ts', 'utf-8')).toContain(
    "import { BillingScreen } from '@features/billing/native/billing-screen'",
  );
  for (const app of ['web', 'native']) {
    expect(
      JSON.parse(tree.read(`apps/${app}/package.json`, 'utf-8') ?? '{}').dependencies,
    ).toMatchObject({ '@features/billing': 'workspace:*' });
  }
  expect(tree.read('features/billing/gate.ts', 'utf-8')).toContain(
    'router.push(AppRoute.Billing())',
  );
  expect(
    JSON.parse(tree.read('features/billing/package.json', 'utf-8') ?? '{}').dependencies,
  ).toHaveProperty('@repo/application', 'workspace:*');
  expect(tree.read('features/billing/journeys/billing-open.journey.ts', 'utf-8')).toContain(
    "Steps.tap(Steps.link('Billing')),",
  );
  expect(tree.exists('features/billing/journeys/billing-open.pw.ts')).toBe(false);
  expect(tree.read('oxlint.config.ts', 'utf-8')).toContain(
    "'/billing': { gate: 'features/billing/gate.ts', routes: ['apps/native/src/app.ts', 'apps/web/src/app.ts'], constructors: ['AppRoute.Billing'] }",
  );
  const registry = tree.read('docs/contributing/architecture/primitives.yaml', 'utf-8') ?? '';
  expect(registry).toContain('  - id: billing\n');
  expect(registry).toContain('  - id: billing-feature\n');
  await Workspace.inFolder(tree, (folder) => {
    expect(Workspace.lintFolder(folder)).toEqual([]);
    expect(checkStructure(folder)).toEqual([]);
    expect(CheckJourneys.checkJourneys(folder)).toEqual([]);
  });
  expect(await Workspace.typeErrorsOf(tree, 'billing')).toEqual([]);
  expect(await Workspace.typeErrorsOf(tree, 'billing', 'features')).toEqual([]);
  await Workspace.inFolder(
    tree,
    async (folder) => {
      await symlink(path.join(Workspace.root, 'node_modules'), path.join(folder, 'node_modules'));
      await symlink(
        path.join(Workspace.root, 'packages/design-system'),
        path.join(folder, 'packages/design-system'),
      );
      await symlink(path.join(Workspace.root, 'packages/sync'), path.join(folder, 'packages/sync'));
      // Vite resolves feature imports and the real platform dependencies from this temporary workspace.
      const run = Bun.spawnSync(
        [
          path.join(Workspace.root, 'node_modules/.bin/vitest'),
          'run',
          '--config',
          path.join(folder, 'features/billing/vitest.config.ts'),
        ],
        { cwd: Workspace.root },
      );
      expect({
        code: run.exitCode,
        output: run.stdout.toString() + run.stderr.toString(),
      }).toMatchObject({ code: 0 });
    },
    path.join(Workspace.root, '.data'),
  );
}, 120_000);

test('a package needs contract/ or types/, and names only known sections', () => {
  expect(PackageGeneratorTs.parseSections('ui,types')).toEqual(['types', 'ui']);
  expect(PackageGeneratorTs.parseSections('contract,commands')).toEqual(['contract', 'commands']);
  expect(() => PackageGeneratorTs.parseSections('ui')).toThrow(
    'A package needs `contract/` or `types/`: the section that says what it offers.',
  );
  expect(() => PackageGeneratorTs.parseSections('types,lib')).toThrow('Unknown sections: lib.');
});

test('a command needs its record in the contract, and a name that is taken fails', async () => {
  const tree = await Workspace.workspace();
  PackageGeneratorTs.addPackage(tree, {
    name: 'billing',
    sections: 'contract,commands',
    record: 'invoice',
    group: 'org',
  });
  PackageGeneratorTs.addPackage(tree, { name: 'drafts', sections: 'contract,commands' });
  expect(() =>
    GeneratorTs.addCommand(tree, {
      package: 'drafts',
      name: 'pay',
      record: 'invoice',
      waits: 'local',
      access: 'organization',
    }),
  ).toThrow('packages/drafts/contract/drafts.ts does not declare `invoiceRecord`.');
  GeneratorTs.addCommand(tree, {
    package: 'billing',
    name: 'pay',
    record: 'invoice',
    waits: 'local',
    access: 'organization',
  });
  expect(() =>
    GeneratorTs.addCommand(tree, {
      package: 'billing',
      name: 'pay',
      record: 'invoice',
      waits: 'local',
      access: 'organization',
    }),
  ).toThrow('packages/billing/contract/billing.ts already declares `pay`.');
  expect(() => PackageGeneratorTs.addPackage(tree, { name: 'billing', sections: 'types' })).toThrow(
    'packages/billing already exists.',
  );
  expect(() => FeatureGeneratorTs.addFeature(tree, { name: 'home' })).toThrow(
    'route Home already exists',
  );
});

test('each package with a contract gets a test that proves its claims, so check-contract passes', async () => {
  const tree = await Workspace.workspace();
  // Neither package asks for `runtime/`, and each one still gets a client half and a proof.
  PackageGeneratorTs.addPackage(tree, { name: 'demo-pad', sections: 'contract,commands' });
  PackageGeneratorTs.addPackage(tree, { name: 'drafts', sections: 'contract' });
  PackageGeneratorTs.addPackage(tree, { name: 'email', sections: 'types' });
  for (const [name, client] of [
    ['demo-pad', 'demoPadClient'],
    ['drafts', 'draftsClient'],
  ]) {
    expect(tree.exists(`packages/${name}/runtime/client.ts`)).toBe(true);
    const proof = tree.read(`packages/${name}/runtime/contract-claims.test.ts`, 'utf-8') ?? '';
    expect(proof).toContain(`import { ${client} } from '@repo/${name}/runtime/client';`);
    expect(proof).toContain(`proveClaims(${client})`);
    // The proof imports `@repo/sync/testing`, so the spec config references sync's.
    const spec = JSON.parse(tree.read(`packages/${name}/tsconfig.spec.json`, 'utf-8') ?? '{}');
    expect(spec.references).toContainEqual({ path: '../sync/tsconfig.spec.json' });
  }
  expect(tree.exists('packages/email/runtime')).toBe(false);
  const findings = await Workspace.inFolder(
    tree,
    (folder) =>
      CheckContract.checkContract(folder, { engineRoot: Workspace.root, baseCommit: null }),
    path.join(Workspace.root, '.data'),
  );
  expect(findings.map((finding) => finding.id)).not.toContain('check-contract/claims-not-proven');
});

test('a package owns no record until --record names one, and repo/ needs runtime/ and a record', async () => {
  const tree = await Workspace.workspace();
  PackageGeneratorTs.addPackage(tree, { name: 'email', sections: 'types,service,testing' });
  expect(tree.children('packages/email/types')).toEqual(['.gitkeep']);
  expect(tree.children('packages/email/service')).toEqual(['.gitkeep']);
  expect(tree.exists('packages/email/repo')).toBe(false);
  expect(tree.exists('packages/email/contract')).toBe(false);
  expect(() =>
    PackageGeneratorTs.addPackage(tree, {
      name: 'ledger',
      sections: 'contract,repo',
      record: 'entry',
      group: 'org',
    }),
  ).toThrow('A package with `repo/` needs `runtime/`.');
  expect(() =>
    PackageGeneratorTs.addPackage(tree, { name: 'ledger', sections: 'contract', record: 'entry' }),
  ).toThrow('A record needs its sync group.');
  expect(() =>
    PackageGeneratorTs.addPackage(tree, { name: 'ledger', sections: 'contract,repo,runtime' }),
  ).toThrow('Name the first one with `--record=<name>`.');
  expect(() =>
    PackageGeneratorTs.addPackage(tree, { name: 'ledger', sections: 'types,commands' }),
  ).toThrow('A package with `commands/` needs `contract/`');
  expect(() =>
    PackageGeneratorTs.addPackage(tree, {
      name: 'ledger',
      sections: 'types',
      record: 'entry',
      group: 'org',
    }),
  ).toThrow('A record is declared in `contract/`.');
  await Workspace.inFolder(tree, (folder) => expect(checkStructure(folder)).toEqual([]));
});

test('a record gets a table and SQL migration only in a package with repo/', async () => {
  const tree = await Workspace.workspace();
  PackageGeneratorTs.addPackage(tree, {
    name: 'ledger',
    sections: 'contract,repo,runtime',
    record: 'entry',
    group: 'org',
  });
  PackageGeneratorTs.addPackage(tree, { name: 'drafts', sections: 'contract' });
  RecordGeneratorTs.recordGenerator(tree, { package: 'ledger', name: 'account', group: 'org' });
  RecordGeneratorTs.recordGenerator(tree, { package: 'drafts', name: 'draft', group: 'org' });
  expect(tree.read('packages/ledger/repo/schema.ts', 'utf-8')).toContain(
    'export const AccountDbRow = Schema.Struct({',
  );
  expect(tree.exists('packages/ledger/repo/account.ts')).toBe(true);
  expect(tree.exists('packages/ledger/repo/migrations/0001_entry.sql')).toBe(true);
  expect(tree.exists('packages/ledger/repo/migrations/0002_account.sql')).toBe(true);
  expect(tree.exists('packages/drafts/repo')).toBe(false);
  expect(await Workspace.typeErrorsOf(tree, 'ledger')).toEqual([]);
  await Workspace.inFolder(tree, (folder) => {
    expect(Workspace.lintFolder(folder)).toEqual([]);
    expect(checkStructure(folder)).toEqual([]);
    expect(CheckDb.checkDb(folder)).toEqual([]);
  });
}, 120_000);

test('feature route keys and URLs cannot collide or partially mutate the workspace', async () => {
  for (const name of ['home', 'not-found']) {
    const tree = await Workspace.workspace();
    const before = tree.listChanges();
    expect(() => FeatureGeneratorTs.addFeature(tree, { name })).toThrow('already exists');
    expect(tree.listChanges()).toEqual(before);
  }
  const tree = await Workspace.workspace();
  const file = 'packages/application/ui/routes.ts';
  tree.write(
    file,
    (tree.read(file, 'utf-8') ?? '').replace(
      'Route.union({',
      "Route.union({\n  ExistingBilling: Route.make('/billing'),",
    ),
  );
  const before = tree.listChanges();
  expect(() => FeatureGeneratorTs.addFeature(tree, { name: 'billing' })).toThrow(
    'route /billing already exists',
  );
  expect(tree.listChanges()).toEqual(before);
});

test('a second feature appends a reachable destination to each host without replacing the first', async () => {
  const tree = await Workspace.workspace();
  FeatureGeneratorTs.addFeature(tree, { name: 'site-visits' });
  FeatureGeneratorTs.addFeature(tree, { name: 'invoices' });
  for (const platform of ['web', 'native']) {
    const app = tree.read(`apps/${platform}/src/app.ts`, 'utf-8') ?? '';
    const first = "label: 'Site visits', href: AppRoute.SiteVisits.href()";
    const second = "label: 'Invoices', href: AppRoute.Invoices.href()";
    expect(app.split(first)).toHaveLength(2);
    expect(app.split(second)).toHaveLength(2);
    expect(app.indexOf(second)).toBeGreaterThan(app.indexOf(first));
    expect(app).toContain('SiteVisits: () => SiteVisitsScreen(');
    expect(app).toContain('Invoices: () => InvoicesScreen(');
    expect(app).not.toContain('records: [{');
  }
  expect(tree.read('apps/web/src/app.ts', 'utf-8')?.split('import { skeleton }')).toHaveLength(2);
  expect(await Workspace.typeErrorsOf(tree, 'site-visits', 'features')).toEqual([]);
}, 60_000);

test('an app without the shared destinations array still gets its route and keeps its own navigation', async () => {
  const tree = await Workspace.workspace();
  const file = 'apps/web/src/app.ts';
  const legacy = (tree.read(file, 'utf-8') ?? '').replaceAll('destinations', 'customNavigation');
  tree.write(file, legacy);
  FeatureGeneratorTs.addFeature(tree, { name: 'site-visits' });
  const app = tree.read(file, 'utf-8') ?? '';
  expect(app).toContain('SiteVisits: () => SiteVisitsScreen(');
  expect(app).not.toContain('AppRoute.SiteVisits.href()');
  expect(app).toContain('const customNavigation');
  expect(tree.read('features/site-visits/journeys/site-visits-open.journey.ts', 'utf-8')).toContain(
    "Steps.open('/site-visits'),",
  );
});
