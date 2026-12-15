import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Props from '@tools/design-system/props';
import * as System from '@tools/design-system/system';

/** A scratch repository with `files`, removed after `use`. */
async function withRepository<T>(files: Record<string, string>, use: (root: string) => T) {
  const root = await mkdtemp(path.join(tmpdir(), 'design-system-'));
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

test('the Components section of DESIGN.md names the folders and the modules outside the system', async () => {
  const design = [
    '# Design',
    '## Components',
    'The system agents compose from.',
    '- Folders: `components/ui/`, `packages/kit/web`',
    '- Outside the system: `block-*`, `ix-*`',
    '## Tokens',
    '- Folders: `elsewhere`',
  ].join('\n');
  expect(await withRepository({ 'DESIGN.md': design }, System.componentsSection)).toEqual({
    folders: ['components/ui', 'packages/kit/web'],
    outside: ['block-*', 'ix-*'],
  });
  expect(await withRepository({ 'DESIGN.md': '# Design\n' }, System.componentsSection)).toEqual({
    folders: System.defaultFolders,
    outside: [],
  });
});

test('systemModules groups the hosts of a module, finds its meta and marks modules outside the system', async () => {
  const modules = await withRepository(
    {
      'DESIGN.md': [
        '## Components',
        '- Folders: `packages/kit/ui/web`, `packages/kit/ui/native`, `components`',
        '- Outside the system: `block-*`',
      ].join('\n'),
      'packages/kit/package.json': '{ "name": "@repo/kit" }',
      'packages/kit/ui/web/button.ts':
        'export function button(h: unknown) { return h; }\nexport const buttonParts = 1;',
      'packages/kit/ui/native/button.ts': 'export const button = (h: unknown) => h;',
      'packages/kit/ui/web/block-login.ts': 'export const BlockLogin = () => null;',
      'packages/kit/ui/web/helpers.ts': 'export const helper = 1;',
      'packages/kit/ui/web/button.test.ts': 'export const Probe = 1;',
      'packages/kit/ui/button.meta.ts': "export const buttonMeta = { component: 'button' };",
      'components/card.tsx': 'const Card = () => null;\nexport { Card, type CardProps };',
      'components/card.native.tsx': 'export const Card = () => null;',
    },
    System.systemModules,
  );
  expect(
    modules.map(({ key, metaFile, outside, files, metas }) => ({
      key,
      metaFile,
      outside,
      metas: metas.map(({ value }) => value),
      files: files.map(({ file, host, specifier, components }) => [
        file,
        host,
        specifier,
        components.map(({ name }) => name).join(','),
      ]),
    })),
  ).toEqual([
    {
      key: 'packages/kit/ui/block-login',
      metaFile: 'packages/kit/ui/block-login.meta.ts',
      outside: 'block-*',
      metas: [],
      files: [
        ['packages/kit/ui/web/block-login.ts', 'web', '@repo/kit/ui/web/block-login', 'BlockLogin'],
      ],
    },
    {
      key: 'packages/kit/ui/button',
      metaFile: 'packages/kit/ui/button.meta.ts',
      outside: null,
      metas: [{ component: 'button' }],
      files: [
        ['packages/kit/ui/web/button.ts', 'web', '@repo/kit/ui/web/button', 'button'],
        ['packages/kit/ui/native/button.ts', 'native', '@repo/kit/ui/native/button', 'button'],
      ],
    },
    {
      key: 'components/card',
      metaFile: 'components/card.meta.ts',
      outside: null,
      metas: [],
      files: [
        ['components/card.native.tsx', 'native', null, 'Card'],
        ['components/card.tsx', 'any', null, 'Card'],
      ],
    },
  ]);
});

test('readMetas reads literal metas and names each value that is not a literal', async () => {
  const read = await withRepository(
    {
      'button.meta.ts': [
        "import type { ComponentMeta } from '@repo/design-system/ui/component-meta';",
        'const shared = { max: 1 };',
        'export const buttonMeta = {',
        "  component: 'Button',",
        "  whenNotToUse: [{ when: 'Navigating', why: 'A link opens in a tab.', instead: 'Link' }],",
        "  limits: { maxLabelChars: 24, maxPerView: { prop: 'variant', value: ['primary'], max: -1 } },",
        '  example: `Button(h)`,',
        '} satisfies ComponentMeta;',
        'export const brokenMeta = { component: shared.max, ...shared };',
      ].join('\n'),
    },
    (root) => System.readMetas(path.join(root, 'button.meta.ts')),
  );
  expect(read.metas).toEqual([
    {
      line: 3,
      value: {
        component: 'Button',
        whenNotToUse: [{ when: 'Navigating', why: 'A link opens in a tab.', instead: 'Link' }],
        limits: { maxLabelChars: 24, maxPerView: { prop: 'variant', value: ['primary'], max: -1 } },
        example: 'Button(h)',
      },
    },
  ]);
  expect(read.problems).toEqual([
    { line: 9, problem: '`brokenMeta` holds `shared.max`, which is not a literal.' },
  ]);
});

test('propReader reads literal unions through aliases and imports, and booleans that are not states', async () => {
  const props = await withRepository(
    {
      'packages/kit/ui/options.ts': [
        "export type Tone = 'neutral' | 'danger';",
        "export type BadgeOptions = { readonly tone?: Tone; readonly label: string; readonly flat?: boolean | undefined; readonly disabled?: boolean; readonly kind?: 'a' | 'b' };",
      ].join('\n'),
      'packages/kit/ui/web/badge.ts': [
        "import type { BadgeOptions } from '@repo/kit/ui/options';",
        'export function Badge(h: unknown, options: BadgeOptions) { return h; }',
        'export const Heading = (h: unknown, level: 1 | 2 = 1) => h;',
        'export const Text = (h: unknown) => h;',
      ].join('\n'),
    },
    (root) => {
      const read = Props.propReader(root, [{ root: 'packages/kit', name: '@repo/kit' }]);
      const file = 'packages/kit/ui/web/badge.ts';
      return [read(file, 'Badge'), read(file, 'Heading'), read(file, 'Text')];
    },
  );
  expect(props).toEqual([
    [
      { prop: 'tone', values: ['neutral', 'danger'] },
      { prop: 'kind', values: ['a', 'b'] },
      { prop: 'flat', values: [] },
    ],
    [{ prop: 'level', values: ['1', '2'] }],
    [],
  ]);
});

test('propReader reads the options of an overloaded component from its implementation', async () => {
  const props = await withRepository(
    {
      'packages/kit/ui/options.ts':
        "export type IconOptions = { readonly size?: 'sm' | 'lg'; readonly href?: string };",
      'packages/kit/ui/web/icon.ts': [
        "import type { IconOptions } from '@repo/kit/ui/options';",
        'export function Icon(h: unknown, options?: IconOptions & { readonly href?: undefined }): unknown;',
        'export function Icon(h: unknown, options: IconOptions): unknown;',
        'export function Icon(h: unknown, options: IconOptions = {}) { return h; }',
      ].join('\n'),
    },
    (root) =>
      Props.propReader(root, [{ root: 'packages/kit', name: '@repo/kit' }])(
        'packages/kit/ui/web/icon.ts',
        'Icon',
      ),
  );
  expect(props).toEqual([{ prop: 'size', values: ['sm', 'lg'] }]);
});

test('systemIndex maps each import path to its module, host and components, with the lint fields of each meta', async () => {
  const index = await withRepository(
    {
      'packages/design-system/package.json': '{ "name": "@repo/design-system" }',
      'packages/design-system/ui/web/badge.ts':
        "export function Badge(h: unknown, options: { tone?: 'neutral' | 'danger' } = {}) { return h; }",
      'packages/design-system/ui/badge.meta.ts': [
        'export const badgeMeta = {',
        "  component: 'Badge',",
        "  whenNotToUse: [{ when: 'A count', why: 'It reads as a tag.', instead: 'Count' }],",
        "  aliases: ['chip'],",
        "  allowedClasses: ['h-*'],",
        "  example: 'Badge(h)',",
        '};',
      ].join('\n'),
    },
    (root) => System.systemIndex(root, System.systemModules(root)),
  );
  expect(index.packageRoots).toEqual(['packages/design-system']);
  expect(index.imports).toEqual({
    '@repo/design-system/ui/web/badge': {
      module: 'packages/design-system/ui/badge',
      host: 'web',
      components: { Badge: [{ prop: 'tone', values: ['neutral', 'danger'] }] },
    },
  });
  expect(index.metas).toEqual({
    'packages/design-system/ui/badge': [
      { component: 'Badge', instead: ['Count'], allowedClasses: ['h-*'] },
    ],
  });
});
