import { expect, test } from 'bun:test';

import * as LintImports from '@tools/testing/lint-imports';

const file = 'apps/web/src/example.ts';
const check = (source: string, target = file) =>
  LintImports.lint({ [target]: source }, ['repo-effect']);

test('no-switch rejects switch statements in product code', async () => {
  expect(
    await check(
      [
        'export function label(kind: "a" | "b") {',
        '  switch (kind) {',
        '    case "a": return 1;',
        '    case "b": return 2;',
        '  }',
        '}',
      ].join('\n'),
    ),
  ).toEqual([`${file} repo-effect/no-switch`]);
});

test('use-null-for-stateless-model rejects Schema.Struct({}) as a component model', async () => {
  expect(
    await check(
      [
        "import { Schema } from 'effect';",
        'export const spec = { name: "Demo", model: Schema.Struct({}) };',
      ].join('\n'),
    ),
  ).toEqual([`${file} repo-effect/use-null-for-stateless-model`]);

  expect(
    await check(
      [
        "import { Schema } from 'effect';",
        'export const spec = { name: "Demo", model: Schema.Null };',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('keep-effect-import-names rejects aliased shadowed imports and unqualified Record or Array statics', async () => {
  expect(
    await check(
      [
        "import { Array as Arr } from 'effect';",
        'export type MapLike = Record<string, number>;',
        'export const copy = Array.from([1, 2]);',
        'export const keep = Arr.length;',
      ].join('\n'),
    ),
  ).toEqual([
    `${file} repo-effect/keep-effect-import-names`,
    `${file} repo-effect/keep-effect-import-names`,
    `${file} repo-effect/keep-effect-import-names`,
  ]);

  expect(
    await check(
      [
        "import { Array } from 'effect';",
        'export type MapLike = globalThis.Record<string, number>;',
        'export const copy = globalThis.Array.from([1, 2]);',
        'export const empty = Array.isReadonlyArrayEmpty([]);',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('evolve-model-fields rejects UiStruct.evolve and spreading $.model', async () => {
  expect(
    await check(
      [
        "import * as UiStruct from 'effect/ui/UiStruct';",
        'export const update = ($: { model: { a: number } }) => ({ ...$.model, a: 1 });',
        'export const helper = (s: { a: number }) => UiStruct.evolve(s, { a: 2 });',
      ].join('\n'),
    ),
  ).toEqual([`${file} repo-effect/evolve-model-fields`, `${file} repo-effect/evolve-model-fields`]);
});

test('render-optional-children-with-and rejects nullish ternaries inside .children()', async () => {
  expect(
    await check(
      [
        'export const view = (h: any, show: boolean) =>',
        '  h.div.children(show ? h.span.children("hi") : null);',
      ].join('\n'),
    ),
  ).toEqual([`${file} repo-effect/render-optional-children-with-and`]);

  expect(
    await check(
      [
        'export const view = (h: any, show: boolean) =>',
        '  h.div.children(show && h.span.children("hi"), show ? h.span : h.p);',
      ].join('\n'),
    ),
  ).toEqual([]);
});

test('prefer-union-variant-guards rejects direct _tag checks for guarded Effect variants', async () => {
  expect(
    await check(
      [
        'export const ok = (r: { _tag: string }) => r._tag === "Success" || r._tag !== "None";',
      ].join('\n'),
    ),
  ).toEqual([
    `${file} repo-effect/prefer-union-variant-guards`,
    `${file} repo-effect/prefer-union-variant-guards`,
  ]);
});

test('prefer-effect-array-helpers rejects zero-length checks on known array expressions', async () => {
  expect(
    await check(
      [
        'export const hasAny = (items: number[]) => items.filter((n) => n > 0).length > 0;',
        'export const noKeys = (obj: globalThis.Record<string, number>) => Object.keys(obj).length === 0;',
        'export const isBlank = (text: string) => text.length === 0;',
      ].join('\n'),
    ),
  ).toEqual([
    `${file} repo-effect/prefer-effect-array-helpers`,
    `${file} repo-effect/prefer-effect-array-helpers`,
  ]);
});

test('pascal-case-components-only rejects PascalCase stateless view helpers and allows lowerCamelCase and Components', async () => {
  expect(
    await check(
      [
        'export function CardRow(h: unknown) { return h; }',
        'export const BadgeTag = (h: unknown) => h;',
        'export function cardRow(h: unknown) { return h; }',
        'export const Counter = { make: () => null }.make();',
      ].join('\n'),
    ),
  ).toEqual([
    `${file} repo-effect/pascal-case-components-only`,
    `${file} repo-effect/pascal-case-components-only`,
  ]);
});
