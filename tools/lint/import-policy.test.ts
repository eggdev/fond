import { expect, test } from 'bun:test';

import * as LintImports from '@tools/testing/lint-imports';

test('Oxlint rejects relative, @apps/ and bare package imports', async () => {
  expect(
    await LintImports.lint({
      'bad.ts': [
        'import "./side-effect";',
        'export { value } from "../parent";',
        'export * from "./exports";',
        'export const lazy = import("./dynamic");',
        'export type Item = import("./types").Item;',
        'export const common = require("../common");',
        'export const resolved = require.resolve("./resolved");',
        'import legacy = require("./legacy"); export { legacy };',
        'export const template = import(`./template`);',
        'import "@repo/projects";',
        'import "@apps/api/worker";',
        'import "@features/notes";',
      ].join('\n'),
    }),
  ).toEqual([
    ...Array.from({ length: 12 }, () => 'bad.ts aliases-only'),
    'bad.ts no-reexports',
    'bad.ts no-reexports',
  ]);
  expect(
    await LintImports.lint({
      'clean.ts':
        'import "@/lib/auth-context"; import "@repo/sync/runtime/boot"; import "@tools/lint/check-manifests"; import "node:fs"; import "@features/notes/gate";',
    }),
  ).toEqual([]);
});

test('a re-export fails, and a local export passes', async () => {
  expect(
    await LintImports.lint({
      'reexports.ts': [
        'export { git } from "@repo/runtime/service/git";',
        'export { git as run } from "@repo/runtime/service/git";',
        'export * from "@repo/runtime/repo/schema";',
        'export * as schema from "@repo/runtime/repo/schema";',
        'export type { Outcome } from "@repo/runtime/types/contracts";',
        'export * from "stripe";',
      ].join('\n'),
    }),
  ).toEqual(Array.from({ length: 6 }, () => 'reexports.ts no-reexports'));
  expect(
    await LintImports.lint({
      'local.ts': [
        'import { git } from "@repo/runtime/service/git";',
        'export const value = 1;',
        'export function run() { return git; }',
        'const hidden = 2;',
        'export { hidden };',
        'export type Item = { id: string };',
      ].join('\n'),
    }),
  ).toEqual([]);
});

test('imports go from apps to features to packages, and never back', async () => {
  expect(
    await LintImports.lint({
      'packages/projects/service/plans.ts':
        'import "@features/notes/gate"; import "@tools/lint/check-manifests"; import "@/lib/auth";',
      'features/notes/gate.ts': 'import "@tools/testing/in-repo"; import "@/routes";',
    }),
  ).toEqual([
    'features/notes/gate.ts tier-direction',
    'features/notes/gate.ts tier-direction',
    'packages/projects/service/plans.ts tier-direction',
    'packages/projects/service/plans.ts tier-direction',
    'packages/projects/service/plans.ts tier-direction',
  ]);
  expect(
    await LintImports.lint({
      'features/notes/gate.ts':
        'import "@repo/notes/contract/notes"; import "@features/notes/screens/list";',
      'apps/web/src/main.tsx':
        'import "@features/notes/gate"; import "@repo/sync/runtime/boot"; import "@/routes";',
      'packages/notes/ui/title.tsx': 'import "@repo/design-system/ui/button";',
    }),
  ).toEqual([]);
});

test('a feature never imports another feature, and private sections stay in their package', async () => {
  expect(
    await LintImports.lint({
      'features/notes/screens/list.tsx': 'import "@features/billing/gate";',
      'features/notes/gate.ts': 'import "@repo/notes/runtime/server.server";',
      'packages/billing/service/charge.ts':
        'import "@repo/notes/repo/schema"; import "@repo/notes/config/keys"; import "@repo/notes/src/server";',
      'packages/notes/ui/list.tsx': 'import "@repo/notes/lib/util";',
    }),
  ).toEqual([
    'features/notes/gate.ts section-access',
    'features/notes/gate.ts server-only',
    'features/notes/screens/list.tsx feature-isolation',
    'packages/billing/service/charge.ts section-access',
    'packages/billing/service/charge.ts section-access',
    'packages/billing/service/charge.ts section-access',
    'packages/notes/ui/list.tsx section-access',
  ]);
  expect(
    await LintImports.lint({
      'packages/notes/service/notes.ts':
        'import "@repo/notes/repo/schema"; import "@repo/notes/config/keys"; import "@repo/identity/service/actor";',
      'apps/api/package.json': LintImports.serverApp,
      'apps/api/src/main.ts': 'import "@repo/notes/runtime/server.server";',
      'packages/notes/runtime/server.server.ts': 'import "@repo/notes/commands/rename.server";',
      'packages/billing/test/charge.test.ts': 'import "@repo/notes/runtime/live.server";',
      'packages/notes/testing/notes.ts':
        'import "@repo/notes/service/notes"; import "@repo/sync/repo/schema";',
    }),
  ).toEqual(['packages/notes/testing/notes.ts section-access']);
});

test('fixtures/ is a package section, so its imports pass the boundary rules', async () => {
  expect(
    await LintImports.lint({
      'apps/web/src/gallery-agents.ts': 'import "@repo/design-system/fixtures/agent-apps";',
      'packages/design-system/fixtures/agent-apps.ts': 'import "@repo/design-system/ui/agent-kit";',
    }),
  ).toEqual([]);
});

test('client code never imports server code, and server code may', async () => {
  expect(
    await LintImports.lint({
      'packages/notes/ui/title.tsx':
        'import "@repo/notes/service/notes"; import "@repo/notes/commands/rename.server";',
      'packages/notes/commands/rename.ts': 'import "@repo/notes/repo/schema";',
      'apps/web/src/main.tsx': 'import "@repo/notes/service/notes";',
      'packages/notes/runtime/boot.ts': 'import "@repo/notes/service/notes";',
    }),
  ).toEqual([
    'apps/web/src/main.tsx server-only',
    'packages/notes/commands/rename.ts server-only',
    'packages/notes/runtime/boot.ts server-only',
    'packages/notes/ui/title.tsx server-only',
    'packages/notes/ui/title.tsx server-only',
  ]);
  expect(
    await LintImports.lint({
      'packages/notes/commands/rename.server.ts':
        'import "@repo/notes/repo/schema"; import "@repo/notes/service/notes";',
      'packages/notes/service/notes.ts': 'import "@repo/notes/repo/schema";',
      'packages/notes/runtime/server.server.ts':
        'import "@repo/notes/commands/rename.server"; import "@repo/notes/service/notes";',
      'apps/api/package.json': LintImports.serverApp,
      'apps/api/src/main.ts': 'import "@repo/notes/service/notes";',
      'packages/notes/ui/title.tsx':
        'import "@repo/notes/commands/rename"; import "@repo/notes/contract/notes"; import "@repo/notes/workflows/approval.machine";',
    }),
  ).toEqual([]);
  expect(
    await LintImports.lint({
      'packages/notes/ui/title.tsx': 'import "@repo/notes/workflows/approval.server";',
    }),
  ).toEqual(['packages/notes/ui/title.tsx server-only']);
});

test('an import that closes a package cycle fails at each end, and passes once the cycle is gone', async () => {
  expect(
    await LintImports.lint({
      'packages/access/service/access.ts': 'import "@repo/sync/service/sync";',
      'packages/sync/service/sync.ts': 'import "@repo/storage/service/connection";',
      'packages/storage/test/connection.test.ts': 'import "@repo/access/service/access";',
    }),
  ).toEqual([
    'packages/access/service/access.ts no-cycles',
    'packages/storage/test/connection.test.ts no-cycles',
    'packages/sync/service/sync.ts no-cycles',
  ]);
  expect(
    await LintImports.lint({
      'packages/access/service/access.ts': 'import "@repo/sync/service/sync";',
      'packages/sync/service/sync.ts': 'import "@repo/storage/service/connection";',
      'packages/storage/test/connection.test.ts': 'import "@repo/storage/service/connection";',
    }),
  ).toEqual([]);
});

test('Node-loaded lint plugins use sibling JavaScript modules while application aliases stay required', async () => {
  expect(
    await LintImports.lint({
      'tools/lint/plugin.mjs': "import { check } from './helper.mjs'; export const rule = check;",
      'tools/lint/parent.mjs': "import '../helper.mjs';",
      'tools/lint/typescript.mjs': "import './helper.ts';",
      'features/notes/model/logic.ts': "import './helper.mjs';",
      'tools/check-x.ts': "import './helper.mjs';",
    }),
  ).toEqual([
    'features/notes/model/logic.ts aliases-only',
    'tools/check-x.ts aliases-only',
    'tools/lint/parent.mjs aliases-only',
    'tools/lint/typescript.mjs aliases-only',
  ]);
});

test('namespace-imports requires namespace imports for multi-export project modules and allows single-export and type-only imports', async () => {
  expect(
    await LintImports.lint({
      'packages/notes/contract/notes.ts': 'export const Note = 1;\nexport const NoteId = 2;\n',
      'packages/notes/contract/title.ts':
        'export const Title = 1;\nexport type TitleValue = string;\n',
      'packages/design-system/ui/tokens.stylex.ts':
        'export const color = {};\nexport const space = {};\n',
      'features/notes/model/bad.ts': [
        "import { Note, NoteId } from '@repo/notes/contract/notes';",
        'export const both = [Note, NoteId];',
      ].join('\n'),
      'features/notes/model/good.ts': [
        "import * as Notes from '@repo/notes/contract/notes';",
        "import type { TitleValue } from '@repo/notes/contract/title';",
        "import { Title } from '@repo/notes/contract/title';",
        "import { color, space } from '@repo/design-system/ui/tokens.stylex';",
        'export const ok = (x: TitleValue) => [Notes.Note, Title, color, space, x];',
      ].join('\n'),
    }),
  ).toEqual(['features/notes/model/bad.ts namespace-imports']);
});
