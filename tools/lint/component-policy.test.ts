import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as System from '@tools/design-system/system';
import * as ComponentPolicyMjs from '@tools/lint/component-policy.mjs';
import * as LintCounts from '@tools/lint/lint-counts';

const root = path.resolve(import.meta.dir, '../..');

const rules = [
  'design-system-only',
  'require-button-variant',
  'no-restyle',
  'max-label-chars',
  'max-per-view',
];

/** Only this plugin, so the test holds in a project whose `oxlint.config.ts` has not turned the rules on yet. */
const config = JSON.stringify({
  plugins: [],
  jsPlugins: [
    { name: 'repo-components', specifier: path.join(import.meta.dir, 'component-policy.mjs') },
  ],
  rules: Object.fromEntries(rules.map((rule) => [`repo-components/${rule}`, 'error'])),
});

/** A design system with web and native hosts, in a fake repository. */
const designSystem: Record<string, string> = {
  'package.json': '{ "workspaces": ["apps/*", "features/*", "packages/*"] }',
  'packages/design-system/package.json': '{ "name": "@repo/design-system" }',
  'packages/design-system/ui/options.ts': [
    "export type ButtonOptions<M> = { readonly label?: string; readonly onPress?: M; readonly variant?: 'primary' | 'ghost' | 'default'; readonly size?: 'sm' | 'lg'; readonly primary?: boolean; readonly disabled?: boolean; readonly className?: string };",
    "export type CardOptions = { readonly className?: string; readonly flat?: boolean | undefined; readonly size?: 'default' | 'sm' | undefined };",
  ].join('\n'),
  'packages/design-system/ui/web/button.ts': [
    "import type { ButtonOptions } from '@repo/design-system/ui/options';",
    'export function Button<M>(h: unknown, options: ButtonOptions<M> = {}) { return h; }',
  ].join('\n'),
  'packages/design-system/ui/native/button.ts': [
    "import type { ButtonOptions } from '@repo/design-system/ui/options';",
    'export function Button<M>(h: unknown, options: ButtonOptions<M> = {}) { return h; }',
  ].join('\n'),
  'packages/design-system/ui/web/card.ts': [
    "import type { CardOptions } from '@repo/design-system/ui/options';",
    'export function Card(h: unknown, options: CardOptions = {}) { return h; }',
    'export function CardContent(h: unknown, options: CardOptions = {}) { return h; }',
  ].join('\n'),
  'packages/design-system/ui/web/heading.ts':
    'export const Heading = (h: unknown, level: 1 | 2 = 1) => h;',
  'packages/design-system/ui/web/text.ts': 'export const Text = (h: unknown) => h;',
  'packages/design-system/ui/native/text.ts': 'export const Text = (h: unknown) => h;',
  'packages/design-system/ui/web/text-field.ts': 'export function TextField() { return null; }',
  'packages/design-system/ui/native/text-input.ts': 'export function TextInput() { return null; }',
  'packages/design-system/ui/native/checkbox.ts': 'export const Checkbox = () => null;',
  'packages/design-system/ui/web/list.ts':
    'export const List = (h: unknown) => h;\nexport const ListItem = (h: unknown) => h;',
  'packages/design-system/ui/web/label.ts': 'export const Label = (h: unknown) => h;',
  'packages/design-system/ui/web/badge.ts': 'export const Badge = (h: unknown) => h;',
  'packages/design-system/ui/card.meta.ts': [
    'export const cardMeta = {',
    "  component: 'Card',",
    "  whenNotToUse: [{ when: 'A row of a list', why: 'A card per row reads as a demo.', instead: 'ListItem' }],",
    "  allowedClasses: ['h-*'],",
    "  example: 'Card(h)',",
    '};',
  ].join('\n'),
  'packages/design-system/ui/button.meta.ts': [
    'export const buttonMeta = {',
    "  component: 'Button',",
    '  whenNotToUse: [],',
    "  limits: { maxLabelChars: 12, maxPerView: { prop: 'variant', value: ['primary', 'default'], or: [{ prop: 'primary', value: true }], max: 1 } },",
    "  replaces: ['button', 'summary'],",
    "  example: 'Button(h)',",
    '};',
  ].join('\n'),
};

/**
 * Lints files of a fake repository that holds `designSystem` and its index,
 * and lists `file rule message` for each diagnostic of the plugin.
 */
async function lint(
  files: Record<string, string>,
  env: Record<string, string> = {},
): Promise<string[]> {
  const directory = await mkdtemp(path.join(tmpdir(), 'component-rule-'));
  try {
    for (const [name, source] of Object.entries({
      ...designSystem,
      ...files,
      '.oxlintrc.json': config,
    })) {
      await mkdir(path.dirname(path.join(directory, name)), { recursive: true });
      await writeFile(path.join(directory, name), source);
    }
    await mkdir(path.join(directory, '.clutch'), { recursive: true });
    await writeFile(
      path.join(directory, ComponentPolicyMjs.indexFile),
      JSON.stringify(System.systemIndex(directory, System.systemModules(directory))),
    );
    const run = Bun.spawnSync(
      [
        path.resolve(root, 'node_modules/.bin/oxlint'),
        '-c',
        path.join(directory, '.oxlintrc.json'),
        '--format',
        'json',
        path.join(directory, 'apps'),
        path.join(directory, 'features'),
      ],
      { env: { ...process.env, ...env } },
    );
    const result = JSON.parse(run.stdout.toString());
    return result.diagnostics
      .filter((item: { code: string }) => item.code.startsWith('repo-components('))
      .map(
        (item: { code: string; filename: string; message: string }) =>
          `${path.relative(directory, path.resolve(item.filename))} ${item.code.slice('repo-components('.length, -1)} ${item.message}`,
      )
      .toSorted();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** `file component` for each `design-system-only` diagnostic: the element and the suggestion. */
const suggestions = (found: string[]) =>
  found
    .filter((line) => line.split(' ')[1] === 'design-system-only')
    .map((line) => {
      const [element, component, from] = [...line.matchAll(/`([^`]+)`/gu)].map((match) => match[1]);
      return `${line.split(' ')[0]} ${element} ${component} ${from}`;
    });

test('replacement names the first component the system exports for the platform', () => {
  const exports = new Map([
    ['Button', { native: '@repo/design-system/ui/native/button' }],
    ['IconButton', { web: '@repo/design-system/ui/web/icon-button' }],
    ['Text', { any: '@repo/design-system/ui/text' }],
  ]);
  expect(ComponentPolicyMjs.replacement(['Button', 'IconButton'], exports, 'web')).toEqual({
    name: 'IconButton',
    from: '@repo/design-system/ui/web/icon-button',
  });
  expect(ComponentPolicyMjs.replacement(['Button'], exports, 'native')?.from).toBe(
    '@repo/design-system/ui/native/button',
  );
  expect(ComponentPolicyMjs.replacement(['Text'], exports, 'native')?.from).toBe(
    '@repo/design-system/ui/text',
  );
  expect(ComponentPolicyMjs.replacement(['Textarea'], exports)).toBeNull();
  expect(ComponentPolicyMjs.replacement(undefined, exports)).toBeNull();
});

test('platformOf reads a native folder or a native suffix', () => {
  expect(ComponentPolicyMjs.platformOf('features/notes/native/pages.ts')).toBe('native');
  expect(ComponentPolicyMjs.platformOf('apps/app/screen.ios.tsx')).toBe('native');
  expect(ComponentPolicyMjs.platformOf('features/notes/web/pages.ts')).toBe('web');
  expect(ComponentPolicyMjs.platformOf('apps/web/src/app.ts')).toBe('web');
});

test('the design system and tests may render raw elements', () => {
  expect(ComponentPolicyMjs.isExempt('packages/design-system/ui/button.tsx')).toBe(true);
  expect(ComponentPolicyMjs.isExempt('apps/app/lib/command-palette.test.tsx')).toBe(true);
  expect(ComponentPolicyMjs.isExempt('features/notes/journeys/notes-sync.pw.ts')).toBe(true);
  expect(ComponentPolicyMjs.isExempt('packages/notes/testing/render.tsx')).toBe(true);
  expect(ComponentPolicyMjs.isExempt('apps/app/lib/command-palette.tsx')).toBe(false);
  expect(ComponentPolicyMjs.isExempt('packages/design-system-extra/ui/card.tsx')).toBe(false);
  expect(ComponentPolicyMjs.isExempt('packages/ui/card.tsx', ['packages/ui'])).toBe(true);
});

test('repositoryOf finds the folder whose package.json declares workspaces', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'component-root-'));
  try {
    await mkdir(path.join(directory, 'apps/app'), { recursive: true });
    await writeFile(path.join(directory, 'package.json'), '{ "workspaces": ["apps/*"] }');
    await writeFile(path.join(directory, 'apps/app/package.json'), '{ "name": "app" }');
    expect(ComponentPolicyMjs.repositoryOf(path.join(directory, 'apps/app/screen.tsx'))).toBe(
      directory,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('design-system-only names the component for the platform of the file', async () => {
  expect(
    suggestions(
      await lint({
        'features/notes/web/view.ts':
          'export const view = (h) => h.button.children(h.input, h.p, h.h1, h.label, h.ul, h.li);',
        'features/notes/native/view.ts': [
          "import { Pressable as Tap } from '@effect/ui-native/kit';",
          'export const view = (h) => [Tap(h, {}), h.text, h.input];',
        ].join('\n'),
        'apps/app/screen.tsx':
          'export const Screen = () => <><button type="button" /><input type="checkbox" /><summary /></>;',
      }),
    ),
  ).toEqual([
    'apps/app/screen.tsx <button> Button @repo/design-system/ui/web/button',
    'apps/app/screen.tsx <input> TextField @repo/design-system/ui/web/text-field',
    'apps/app/screen.tsx <summary> Button @repo/design-system/ui/web/button',
    'features/notes/native/view.ts <Tap> Button @repo/design-system/ui/native/button',
    'features/notes/native/view.ts <h.input> TextInput @repo/design-system/ui/native/text-input',
    'features/notes/native/view.ts <h.text> Text @repo/design-system/ui/native/text',
    'features/notes/web/view.ts <h.button> Button @repo/design-system/ui/web/button',
    'features/notes/web/view.ts <h.h1> Heading @repo/design-system/ui/web/heading',
    'features/notes/web/view.ts <h.input> TextField @repo/design-system/ui/web/text-field',
    'features/notes/web/view.ts <h.label> Label @repo/design-system/ui/web/label',
    'features/notes/web/view.ts <h.li> ListItem @repo/design-system/ui/web/list',
    'features/notes/web/view.ts <h.p> Text @repo/design-system/ui/web/text',
    'features/notes/web/view.ts <h.ul> List @repo/design-system/ui/web/list',
  ]);
});

test('raw DOM and Effect factories follow the same replacements as JSX in product views', async () => {
  expect(
    suggestions(
      await lint({
        'apps/market-web/src/app.ts': [
          "document.createElement('BUTTON');",
          "h.el('summary');",
          'document.createElement(`input`);',
          "document.createElement('div');",
          "element.el('button');",
          "xml.createElement('button');",
          "h.el('code');",
          "document.createElement('constructor');",
        ].join('\n'),
        'features/notes/web/view.test.ts': "document.createElement('button');",
        'apps/market-native/src/view.ts': 'export const name = (h) => h.text;',
      }),
    ),
  ).toEqual([
    'apps/market-native/src/view.ts <h.text> Text @repo/design-system/ui/native/text',
    'apps/market-web/src/app.ts <button> Button @repo/design-system/ui/web/button',
    'apps/market-web/src/app.ts <input> TextField @repo/design-system/ui/web/text-field',
    'apps/market-web/src/app.ts <summary> Button @repo/design-system/ui/web/button',
  ]);
});

test('design-system-only flags wrapped JSX and React Native elements, and skips what it does not wrap', async () => {
  expect(
    suggestions(
      await lint({
        'apps/app/screen.tsx': `
          import { Pressable as Tap, Text, View, ScrollView, TextInput } from 'react-native';
          import * as RN from 'react-native';
          export function Screen() {
            return (
              <View>
                <ScrollView />
                <button type="button">Save</button>
                <input name="title" />
                <input type="checkbox" />
                <textarea />
                <select />
                <div />
                <Tap />
                <RN.TouchableOpacity />
                <RN.View />
                <Text>Hello</Text>
                <TextInput />
              </View>
            );
          }
        `,
        'apps/app/screen.native.tsx': `
          import { Text, TextInput } from 'react-native';
          export const Screen = () => <><Text>Hi</Text><TextInput /><input type="checkbox" /></>;
        `,
        'apps/app/screen.test.tsx': 'export const Probe = () => <button type="button" />;',
        'packages/design-system/ui/web/probe.tsx':
          'export const Probe = () => <button type="button" />;',
      }),
    ),
  ).toEqual([
    'apps/app/screen.native.tsx <Text> Text @repo/design-system/ui/native/text',
    'apps/app/screen.native.tsx <TextInput> TextInput @repo/design-system/ui/native/text-input',
    'apps/app/screen.native.tsx <input> Checkbox @repo/design-system/ui/native/checkbox',
    'apps/app/screen.tsx <RN.TouchableOpacity> Button @repo/design-system/ui/web/button',
    'apps/app/screen.tsx <Tap> Button @repo/design-system/ui/web/button',
    'apps/app/screen.tsx <Text> Text @repo/design-system/ui/web/text',
    'apps/app/screen.tsx <TextInput> TextField @repo/design-system/ui/web/text-field',
    'apps/app/screen.tsx <button> Button @repo/design-system/ui/web/button',
    'apps/app/screen.tsx <input> TextField @repo/design-system/ui/web/text-field',
    'apps/app/screen.tsx <input> TextField @repo/design-system/ui/web/text-field',
  ]);
});

/** `file rule` for each diagnostic. */
const lines = (found: string[]) => found.map((line) => line.split(' ').slice(0, 2).join(' '));

test('the baseline holds old findings by text and count, and REPO_LINT_ALL reports them all', async () => {
  const files = {
    '.clutch/design-baseline.json': JSON.stringify({
      findings: {
        'features/notes/web/old.ts': { 'repo-components/design-system-only': { 'h.p': 1 } },
      },
    }),
    'features/notes/web/old.ts': 'export const view = (h) => [\n\n  h.p,\n  h.p];',
    'features/notes/web/new.ts': 'export const view = (h) => h.p;',
  };
  expect(lines(await lint(files))).toEqual([
    'features/notes/web/new.ts design-system-only',
    'features/notes/web/old.ts design-system-only',
  ]);
  expect(lines(await lint(files, { REPO_LINT_ALL: '1' }))).toEqual([
    'features/notes/web/new.ts design-system-only',
    'features/notes/web/old.ts design-system-only',
    'features/notes/web/old.ts design-system-only',
  ]);
});

const screen = (body: string) =>
  [
    "import { Button } from '@repo/design-system/ui/web/button';",
    "import { Card, CardContent } from '@repo/design-system/ui/web/card';",
    "import { Heading } from '@repo/design-system/ui/web/heading';",
    "import { Text } from '@repo/design-system/ui/web/text';",
    `export const view = (h) => [${body}];`,
  ].join('\n');

test('no-restyle flags a chained class, a className, a style and an attribute beyond layout, and names the fix', async () => {
  const found = await lint({
    'features/notes/web/screen.ts': screen(
      [
        "Button(h, { label: 'Save', variant: 'ghost' }).class('px-8')",
        "Card(h, { className: 'p-8 shadow-card' })",
        "Heading(h).attr('class', 'text-title')",
        "Text(h).children('x').style({ fontSize: 20, marginTop: 4 })",
      ].join(', '),
    ),
  });
  expect(found.filter((line) => line.includes(' no-restyle '))).toEqual([
    "features/notes/web/screen.ts no-restyle `fontSize` restyles `Text` beyond layout. Use a layout wrapper for spacing, because a restyled component drifts from every other screen that uses it. See DESIGN.md and the component's .meta.ts.",
    "features/notes/web/screen.ts no-restyle `p-8 shadow-card` restyles `Card` beyond layout. Use the prop `size` (`default`, `sm`) or `flat`, a class it allows (`h-*`), another component (`ListItem`) or a layout wrapper for spacing, because a restyled component drifts from every other screen that uses it. See DESIGN.md and the component's .meta.ts.",
    "features/notes/web/screen.ts no-restyle `px-8` restyles `Button` beyond layout. Use the prop `variant` (`primary`, `ghost`, `default`) or `size` (`sm`, `lg`) or `primary` or a layout wrapper for spacing, because a restyled component drifts from every other screen that uses it. See DESIGN.md and the component's .meta.ts.",
    "features/notes/web/screen.ts no-restyle `text-title` restyles `Heading` beyond layout. Use the prop `level` (`1`, `2`) or a layout wrapper for spacing, because a restyled component drifts from every other screen that uses it. See DESIGN.md and the component's .meta.ts.",
  ]);
});

test('no-restyle allows layout, the classes a meta allows, the design system, tests and gallery demos', async () => {
  const allowed = screen(
    [
      "Button(h, { variant: 'ghost', className: 'w-full desktop:hidden -mt-2' })",
      "Card(h, { className: 'h-9 self-start tabular-nums' }).class('mx-auto max-w-md col-span-2 @container')",
      'Text(h).style({ flex: 1, marginHorizontal: 4, maxWidth: 320 })',
      "CardContent(h, { className: 'h-12' })",
    ].join(', '),
  );
  const restyle = screen("Button(h, { variant: 'ghost' }).class('px-8')");
  expect(
    await lint({
      'features/notes/web/screen.ts': allowed,
      'apps/web/src/gallery-buttons.ts': restyle,
      'features/notes/web/screen.test.ts': restyle,
    }),
  ).toEqual([]);
});

test('max-label-chars reads the label option and literal children', async () => {
  const found = await lint({
    'features/notes/web/screen.ts': screen(
      [
        "Button(h, { label: 'Save every change now', variant: 'ghost' })",
        "Button(h, { variant: 'ghost' }).children('Short')",
        "Button(h, { variant: 'ghost' }).children('Discard the whole draft')",
      ].join(', '),
    ),
  });
  expect(found.filter((line) => line.includes(' max-label-chars '))).toEqual([
    "features/notes/web/screen.ts max-label-chars `Discard the whole draft` is 23 characters, over the 12 that `Button` allows. Use a label of 12 characters or fewer, so it fits the control on a phone. See DESIGN.md and the component's .meta.ts.",
    "features/notes/web/screen.ts max-label-chars `Save every change now` is 21 characters, over the 12 that `Button` allows. Use a label of 12 characters or fewer, so it fits the control on a phone. See DESIGN.md and the component's .meta.ts.",
  ]);
});

test('max-per-view counts each value and synonym in one file, beyond the limit', async () => {
  const found = await lint({
    'features/notes/web/one.ts': screen(
      "Button(h, { variant: 'primary' }), Button(h, { variant: 'ghost' })",
    ),
    'features/notes/web/three.ts': screen(
      "Button(h, { variant: 'primary' }), Button(h, { variant: 'default' }), Button(h, { primary: true, variant: 'ghost' })",
    ),
  });
  expect(found.filter((line) => line.includes(' max-per-view '))).toEqual([
    'features/notes/web/three.ts max-per-view `Button` with `variant: "primary" or "default"` appears 3 times in this file, over the 1 that one view allows. Pass another `variant` to the rest, so the screen keeps one clear choice. See DESIGN.md and the component\'s .meta.ts.',
    'features/notes/web/three.ts max-per-view `Button` with `variant: "primary" or "default"` appears 3 times in this file, over the 1 that one view allows. Pass another `variant` to the rest, so the screen keeps one clear choice. See DESIGN.md and the component\'s .meta.ts.',
  ]);
});

test('require-button-variant flags product Button calls without an explicit variant and skips gallery demos', async () => {
  const found = await lint({
    'features/notes/web/bad.ts': screen("Button(h, { label: 'Cancel' })"),
    'features/notes/web/ns-bad.ts': [
      "import * as ButtonModule from '@repo/design-system/ui/web/button';",
      "export const view = (h) => ButtonModule.Button(h, { label: 'Cancel' });",
    ].join('\n'),
    'features/notes/web/good.ts': screen("Button(h, { label: 'Cancel', variant: 'ghost' })"),
    'apps/web/src/gallery-buttons.ts': screen("Button(h, { label: 'Demo' })"),
  });
  expect(
    found
      .filter((line) => line.includes(' require-button-variant '))
      .map((line) => line.split(' ')[0]),
  ).toEqual(['features/notes/web/bad.ts', 'features/notes/web/ns-bad.ts']);
});

test('lint-counts prints one path:count line for each file that breaks the rule', () => {
  expect(LintCounts.ruleCode('repo-components/design-system-only')).toBe(
    'repo-components(design-system-only)',
  );
  expect(
    LintCounts.countLines(
      [
        { code: 'repo-components(design-system-only)', filename: 'apps/b.tsx' },
        { code: 'repo-components(design-system-only)', filename: 'apps/a.tsx' },
        { code: 'repo-classes(no-dark-variant)', filename: 'apps/a.tsx' },
        { code: 'repo-components(design-system-only)', filename: 'apps/b.tsx' },
      ],
      'repo-components/design-system-only',
    ),
  ).toEqual(['apps/a.tsx:1', 'apps/b.tsx:2']);
});
