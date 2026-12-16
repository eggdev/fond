import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckDesignSystem from '@tools/check-design-system';
import * as Baseline from '@tools/design-system/baseline';
import { checkParity } from '@tools/design-system/parity';

const repoRoot = path.resolve(import.meta.dir, '..');

async function makeTempDesignSystem(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), 'check-ds-'));
  await mkdir(path.join(root, 'packages/design-system/ui/web'), { recursive: true });
  await mkdir(path.join(root, 'packages/design-system/ui/native'), { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(root, 'packages/design-system/ui', file);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  }
  return root;
}

test('the repository design system passes adapter parity and shared options checks', () => {
  expect(checkParity(repoRoot)).toEqual([]);
});

test('missing web or native component files and exports fail the parity check', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': 'export type ButtonOptions<M> = { label: string; onPress: M };\n',
    'web/button.ts': [
      "import type { ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: ButtonOptions<M>) { return null; }',
      'export function OnlyWeb(_h: unknown) { return null; }',
    ].join('\n'),
    'native/button.ts': [
      "import type { ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: ButtonOptions<M>) { return null; }',
      'export function OnlyNative(_h: unknown) { return null; }',
    ].join('\n'),
    'web/only-web.ts': 'export function WebCard(_h: unknown) { return null; }\n',
    'native/only-native.ts': 'export function NativeCard(_h: unknown) { return null; }\n',
  });
  try {
    expect(checkParity(root).map((finding) => finding.id)).toEqual([
      'design-system/missing-native-export',
      'design-system/missing-web-export',
      'design-system/missing-native-file',
      'design-system/missing-web-file',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('mismatched or unshared option types and parameter arity fail the parity check', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': [
      'export type ButtonOptions<M> = { label: string; onPress: M };',
      'export type BadgeOptions = { label: string };',
    ].join('\n'),
    'web/button.ts': [
      "import type { ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: ButtonOptions<M>) { return null; }',
      'export function Inline(_h: unknown, _options: { label: string }) { return null; }',
      'export function Arity(_h: unknown, _options: ButtonOptions<unknown>, _extra: string) { return null; }',
    ].join('\n'),
    'native/button.ts': [
      "import type { BadgeOptions, ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: BadgeOptions) { return null; }',
      'export function Inline(_h: unknown, _options: { label: string }) { return null; }',
      'export function Arity(_h: unknown, _options: ButtonOptions<unknown>) { return null; }',
    ].join('\n'),
  });
  try {
    expect(checkParity(root).map((finding) => finding.id)).toEqual([
      'design-system/options-type-mismatch',
      'design-system/unshared-options',
      'design-system/unshared-options',
      'design-system/parameter-mismatch',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('split option contracts recognize aliased imports by their owning module and symbol', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': '',
    'button-options.ts': 'export type ButtonOptions<M> = { onPress: M };\n',
    'web/button.ts': [
      "import type { ButtonOptions as SharedButton } from '@repo/design-system/ui/button-options';",
      'export function Button<M>(_h: unknown, _options: SharedButton<M>) { return null; }',
    ].join('\n'),
    'native/button.ts': [
      "import type { ButtonOptions as NativeButtonOptions } from '@repo/design-system/ui/button-options';",
      'export function Button<M>(_h: unknown, _options: NativeButtonOptions<M>) { return null; }',
    ].join('\n'),
  });
  try {
    expect(checkParity(root)).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('legacy union helper types remain canonical by their exported owner and symbol', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': '',
    'select-options.ts': [
      'export type LegacySelectOptions<M> = { onSelect: (value: string) => M };',
      'export type CompoundSelectOptions<M> = { onChange: (value: string) => M };',
      'export type SelectOptions<M> = LegacySelectOptions<M> | CompoundSelectOptions<M>;',
    ].join('\n'),
    'web/select.ts': [
      "import type { LegacySelectOptions as WebLegacyOptions, SelectOptions as WebOptions } from '@repo/design-system/ui/select-options';",
      'export function Select<M>(_h: unknown, _options: WebOptions<M>) { return null; }',
      'export function LegacySelect<M>(_h: unknown, _options: WebLegacyOptions<M>) { return null; }',
    ].join('\n'),
    'native/select.ts': [
      "import type { LegacySelectOptions as NativeLegacyOptions, SelectOptions as NativeOptions } from '@repo/design-system/ui/select-options';",
      'export function Select<M>(_h: unknown, _options: NativeOptions<M>) { return null; }',
      'export function LegacySelect<M>(_h: unknown, _options: NativeLegacyOptions<M>) { return null; }',
    ].join('\n'),
  });
  try {
    expect(checkParity(root)).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('same-named option types from different owners do not count as one contract', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': '',
    'web-options.ts': 'export type Options<M> = { onWeb: M };\n',
    'native-options.ts': 'export type Options<M> = { onNative: M };\n',
    'web/button.ts': [
      "import type { Options as Shared } from '@repo/design-system/ui/web-options';",
      'export function Button<M>(_h: unknown, _options: Shared<M>) { return null; }',
    ].join('\n'),
    'native/button.ts': [
      "import type { Options as Shared } from '@repo/design-system/ui/native-options';",
      'export function Button<M>(_h: unknown, _options: Shared<M>) { return null; }',
    ].join('\n'),
  });
  try {
    expect(checkParity(root).map((finding) => finding.id)).toEqual([
      'design-system/options-type-mismatch',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('every original options.ts export remains declared there', async () => {
  const source = await Bun.file(path.join(repoRoot, 'packages/design-system/ui/options.ts')).text();
  const originalExports = [
    'Tone',
    'ButtonVariant',
    'ButtonOptions',
    'TextFieldOptions',
    'TextAreaOptions',
    'CheckboxOptions',
    'SwitchOptions',
    'SelectOption',
    'SelectOptions',
    'DialogOptions',
    'TabItem',
    'TabsOptions',
    'BadgeOptions',
    'CardOptions',
    'AlertOptions',
    'MenuItemOption',
    'MenuOptions',
    'SpinnerOptions',
  ];
  for (const name of originalExports) {
    expect(source).toMatch(new RegExp(`export type ${name}(?:<|\\s|=)`, 'u'));
  }
  expect(source).not.toContain('export type {');
});

/**
 * A scratch repository with a small system, the repository's lint plugins and
 * one product screen, for the validator end to end.
 */
async function makeValidatorRepository(files: Record<string, string> = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'check-ds-run-'));
  await symlink(path.join(repoRoot, 'node_modules'), path.join(root, 'node_modules'));
  const plugin = (name: string, file: string) => ({
    name,
    specifier: path.join(repoRoot, 'tools/lint', file),
  });
  for (const [name, source] of Object.entries({
    'package.json': '{ "workspaces": ["features/*", "packages/*"] }',
    'oxlint.config.ts': `export default ${JSON.stringify({
      plugins: [],
      jsPlugins: [
        plugin('repo-components', 'component-policy.mjs'),
        plugin('repo-classes', 'class-policy.mjs'),
      ],
      rules: { 'repo-components/no-restyle': 'error' },
    })};\n`,
    '.clutch/.keep': '',
    'DESIGN.md': '## Components\n- Folders: `packages/kit/ui/web`\n',
    'packages/kit/package.json': '{ "name": "@repo/kit" }',
    'packages/kit/ui/web/button.ts':
      'export function Button(h: unknown, options: { size?: "sm" | "lg" } = {}) { return h; }',
    'packages/kit/ui/web/card.ts': 'export function Card(h: unknown) { return h; }',
    'packages/kit/ui/button.meta.ts':
      "export const buttonMeta = { component: 'Button', whenNotToUse: [], example: 'Button(h)' };",
    'features/notes/web/screen.ts': [
      "import { Button } from '@repo/kit/ui/web/button';",
      "export const view = (h) => Button(h).class('px-8');",
    ].join('\n'),
    ...files,
  })) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), source);
  }
  return root;
}

test('the validator records a baseline, lowers it locally and fails CI on a stale or new finding', async () => {
  const root = await makeValidatorRepository();
  try {
    CheckDesignSystem.validateDesignSystem(root, { ci: false });
    const recorded = CheckDesignSystem.validateDesignSystem(root, {
      ci: false,
      writeBaseline: true,
    });
    expect(recorded.baseline).toEqual({
      'features/notes/web/screen.ts': { 'repo-components/no-restyle': { "class('px-8')": 1 } },
      'packages/kit/ui/web/card.ts': {
        'design-system/missing-meta': { 'packages/kit/ui/card.meta.ts': 1 },
      },
    });
    expect(CheckDesignSystem.validateDesignSystem(root, { ci: true }).errors).toEqual([]);

    await writeFile(
      path.join(root, 'features/notes/web/screen.ts'),
      "import { Button } from '@repo/kit/ui/web/button';\nexport const view = (h) => Button(h, { size: 'lg' });",
    );
    await writeFile(
      path.join(root, 'packages/kit/ui/web/badge.ts'),
      'export function Badge(h: unknown) { return h; }',
    );
    const ci = CheckDesignSystem.validateDesignSystem(root, { ci: true });
    expect(ci.errors.map(({ id, file }) => `${id} ${file}`)).toEqual([
      'design-system/stale-index .clutch/design-system.json',
      'design-system/missing-meta packages/kit/ui/web/badge.ts',
    ]);
    expect(ci.stale).toEqual([
      {
        file: 'features/notes/web/screen.ts',
        rule: 'repo-components/no-restyle',
        text: "class('px-8')",
        from: 1,
        to: 0,
      },
    ]);

    const local = CheckDesignSystem.validateDesignSystem(root, { ci: false });
    expect(local.wrote).toEqual(['.clutch/design-system.json', '.clutch/design-baseline.json']);
    expect(local.errors.map(({ id }) => id)).toEqual(['design-system/missing-meta']);
    expect(Object.keys(Baseline.readBaseline(root))).toEqual(['packages/kit/ui/web/card.ts']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a hook run checks only the edited design files, and a meta that breaks the shape fails outright', async () => {
  const root = await makeValidatorRepository({
    'packages/kit/ui/card.meta.ts': "export const cardMeta = { component: 'Card' };",
  });
  try {
    CheckDesignSystem.validateDesignSystem(root, { ci: false, writeBaseline: true });
    expect(
      CheckDesignSystem.validateDesignSystem(root, {
        ci: false,
        hook: ['features/notes/web/screen.ts'],
      }).errors,
    ).toEqual([]);
    expect(CheckDesignSystem.isDesignFile(root, 'features/notes/web/screen.ts')).toBe(false);
    expect(CheckDesignSystem.isDesignFile(root, 'packages/kit/ui/card.meta.ts')).toBe(true);
    const hook = CheckDesignSystem.validateDesignSystem(root, {
      ci: false,
      hook: ['packages/kit/ui/card.meta.ts'],
    });
    expect(hook.errors.map(({ id, file, problem }) => `${id} ${file} ${problem}`)).toEqual([
      'design-system/invalid-meta packages/kit/ui/card.meta.ts The meta needs `whenNotToUse` as a list of `{ when, why, instead }`, each a sentence.',
      'design-system/invalid-meta packages/kit/ui/card.meta.ts The meta needs an `example`: the canonical call.',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
