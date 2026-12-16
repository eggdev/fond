import { expect, test } from 'bun:test';
import path from 'node:path';

import * as Feature from '@tools/generators/feature/generator.ts';
import * as Workspace from '@tools/generators/testing/workspace';
import * as Remove from '@tools/kickoff-remove-example';

test('only the first feature after removal replaces the default route in both apps', async () => {
  const tree = await Workspace.workspace();
  const root = path.resolve(import.meta.dir, '../../..');
  for (const edit of await Remove.planEdits(root)) {
    if (edit.file.startsWith('apps/') || tree.exists(edit.file)) {
      tree.write(edit.file, edit.next);
    }
  }
  // Kickoff keeps the generator in products that have already removed the example.
  if (!tree.read('apps/web/src/app.ts', 'utf-8')?.includes('kickoffHome')) {
    return;
  }
  Feature.addFeature(tree, { name: 'site-visits' });
  // Native starts at the root of its stack. Pushing that same screen would give it a spurious Back.
  const first = tree.read('apps/native/src/app.ts', 'utf-8');
  expect(first).not.toContain('href: AppRoute.SiteVisits.href()');
  expect(tree.read('apps/web/src/app.ts', 'utf-8')).toContain('href: AppRoute.SiteVisits.href()');
  Feature.addFeature(tree, { name: 'invoices' });
  const firstJourney = tree.read(
    'features/site-visits/journeys/site-visits-open.journey.ts',
    'utf-8',
  );
  const secondJourney = tree.read('features/invoices/journeys/invoices-open.journey.ts', 'utf-8');
  expect(firstJourney).toContain("Steps.open('/'),");
  expect(firstJourney).not.toContain('Steps.tap(');
  expect(secondJourney).toContain("Steps.open('/'),");
  // A native heading can match the link that opened it. Only the destination has this empty state.
  expect(firstJourney).toContain("Steps.text('Nothing in Site visits yet')");
  expect(secondJourney).toContain("Steps.text('Nothing in Invoices yet')");
  expect(secondJourney).toContain("Steps.tap(Steps.link('Invoices'))");
  for (const platform of ['web', 'native']) {
    const app = tree.read(`apps/${platform}/src/app.ts`, 'utf-8') ?? '';
    expect(app).toMatch(/Home: \(\) => SiteVisitsScreen\(/u);
    expect(app).not.toContain('kickoffHome');
    expect(app).toContain('InvoicesScreen(');
    expect(app).toContain('href: AppRoute.Invoices.href()');
    expect(app).not.toContain('notesPage');
  }
  expect(tree.read('apps/native/src/app.test.ts', 'utf-8')).toContain("Locator.text('Site visits'");
});
