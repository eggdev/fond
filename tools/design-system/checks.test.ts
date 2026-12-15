import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Checks from '@tools/design-system/checks';
import * as Inventory from '@tools/design-system/inventory';
import * as System from '@tools/design-system/system';

/** A scratch repository with `files`, removed after `use`. */
async function withRepository<T>(files: Record<string, string>, use: (root: string) => T) {
  const root = await mkdtemp(path.join(tmpdir(), 'design-checks-'));
  try {
    for (const [name, source] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(root, name)), { recursive: true });
      await writeFile(path.join(root, name), source);
    }
    return use(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const valid = {
  component: 'Button',
  whenNotToUse: [{ when: 'Navigating', why: 'A link opens in a tab.', instead: 'Link' }],
  limits: {
    maxLabelChars: 24,
    maxPerView: {
      prop: 'variant',
      value: ['primary', 'default'],
      or: [{ prop: 'primary', value: true }],
      max: 1,
    },
  },
  replaces: ['button'],
  example: "Button(h, { label: 'Save', variant: 'primary' })",
};

test('metaShapeProblems accepts the ComponentMeta shape and names each break', () => {
  const components = new Set(['Button', 'IconButton']);
  expect(Checks.metaShapeProblems(valid, components)).toEqual([]);
  expect(
    Checks.metaShapeProblems(
      {
        component: 'Link',
        whenNotToUse: [{ when: 'Navigating', why: '' }],
        limits: {
          maxLabelChars: 0,
          maxPerView: { prop: 'variant', value: [], max: 1.5 },
          maxWords: 3,
        },
        replaces: 'button',
        tone: 'calm',
      },
      components,
    ),
  ).toEqual([
    'has `tone`, which `ComponentMeta` does not define.',
    'names `Link`, which the module does not export. It exports `Button`, `IconButton`.',
    'needs `whenNotToUse` as a list of `{ when, why, instead }`, each a sentence.',
    'needs an `example`: the canonical call.',
    'needs `replaces` as a list of words.',
    'has the limit `maxWords`, which the validator does not check.',
    'needs `limits.maxLabelChars` as a whole number above 0.',
    'needs `limits.maxPerView` as `{ prop, value, max }`, with `value` a literal or a list of them, `or` a list of `{ prop, value }`, and `max` a whole number.',
  ]);
});

const system = {
  'DESIGN.md':
    '## Components\n- Folders: `packages/design-system/ui/web`\n- Outside the system: `block-*`\n',
  'packages/design-system/package.json': '{ "name": "@repo/design-system" }',
  'packages/design-system/ui/web/button.ts': 'export function Button() {}',
  'packages/design-system/ui/web/card.ts':
    'export function Card() {}\nexport function CardContent() {}',
  'packages/design-system/ui/web/badge.ts': 'export function Badge() {}',
  'packages/design-system/ui/web/block-login.ts': 'export function BlockLogin() {}',
  'packages/design-system/ui/button.meta.ts': `export const buttonMeta = ${JSON.stringify({ ...valid, component: 'Button' })};`,
  'packages/design-system/ui/badge.meta.ts':
    "export const badgeMeta = { component: 'Chip', whenNotToUse: [], example: 'Badge(h)', tone: Math.PI };",
  'packages/design-system/ui/chip.meta.ts': "export const chipMeta = { component: 'Chip' };",
};

test('metaFindings holds a missing meta for the baseline and fails a broken or orphan meta', async () => {
  const found = await withRepository(system, (root) =>
    Checks.metaFindings(root, System.systemModules(root)),
  );
  expect(found.baselined.map(({ file, rule, text }) => `${file} ${rule} ${text}`)).toEqual([
    'packages/design-system/ui/web/card.ts design-system/missing-meta packages/design-system/ui/card.meta.ts',
  ]);
  expect(found.errors.map(({ file, problem }) => `${file} ${problem}`)).toEqual([
    'packages/design-system/ui/badge.meta.ts `badgeMeta` holds `Math.PI`, which is not a literal.',
    'packages/design-system/ui/chip.meta.ts The meta sits next to no component module.',
  ]);
});

test('docsFindings names a component that a doc lists, calls or imports and the system does not have', async () => {
  const docs = [
    '| Job | Components |',
    '| --- | --- |',
    '| Actions | `Button`, `Stack`, and `Card` | Not a list: `Gallery`, `Team` |',
    'Compose `Button(h, { … })` and `Toolbar(h)`, render `<Panel size="sm" />`.',
    'Import `@repo/design-system/ui/web/button` and `@repo/design-system/ui/web/toolbar`.',
    'A planned row: `Button`, `MobileTabBar` _(planned)_.',
    'A placeholder: `<Workspace> ↕` and `Escape` closes it.',
  ].join('\n');
  const found = await withRepository({ ...system, 'docs/design/components.md': docs }, (root) =>
    Checks.docsFindings(root, System.systemModules(root)),
  );
  expect(found.map(({ file, line, text }) => `${file}:${line} ${text}`)).toEqual([
    'docs/design/components.md:3 Stack',
    'docs/design/components.md:4 Toolbar',
    'docs/design/components.md:4 Panel',
    'docs/design/components.md:5 @repo/design-system/ui/web/toolbar',
  ]);
});

test('docsFindings reads the backticked name that starts a table cell, and skips a planned one', async () => {
  const docs = [
    '| Job | Product choice |',
    '| --- | --- |',
    "| An action | `Button`, `variant: 'link'` |",
    '| A badge | `Pill` |',
    '| Phone navigation | `MobileTabBar` _(planned)_ |',
    '| A count | Caption text with `tabular-nums`, as `Counter` does |',
    'Prose with `Chip` alone is not a table cell.',
  ].join('\n');
  const found = await withRepository({ ...system, 'docs/design/components.md': docs }, (root) =>
    Checks.docsFindings(root, System.systemModules(root)),
  );
  expect(found.map(({ file, line, text }) => `${file}:${line} ${text}`)).toEqual([
    'docs/design/components.md:4 Pill',
  ]);
});

test('inventoryFindings holds the inventory to every web module and the block count', async () => {
  const modules = {
    'packages/design-system/ui/web/button.ts': 'export const Button = 1;\n',
    'packages/design-system/ui/web/sheet.ts': 'export const Sheet = 1;\n',
    'packages/design-system/ui/web/block-login.ts': 'export const BlockLogin = 1;\n',
  };
  const page = (text: string) => ({ ...modules, 'docs/design/inventory.md': text });
  const gaps = await withRepository(
    page('Core:\n\n```text\nbutton dialog\n```\n\nThe 2 `block-*` modules.\n'),
    Inventory.inventoryFindings,
  );
  expect(gaps.map(({ line, problem, fix }) => `${line ?? '-'} ${problem} ${fix}`)).toEqual([
    '- `sheet` is a module of `packages/design-system/ui/web/` that the inventory leaves out. Add it to the group of its kind.',
    '4 `dialog` names no module in `packages/design-system/ui/web/`. Fix the name, or remove it.',
    '- The folder has 1 `block-*` modules. Say "the 1 `block-*` modules".',
  ]);
  expect(
    await withRepository(
      page('```text\nbutton sheet\n```\nThe 1 `block-*` modules.\n'),
      Inventory.inventoryFindings,
    ),
  ).toEqual([]);
  expect(await withRepository(modules, Inventory.inventoryFindings)).toEqual([]);
});
