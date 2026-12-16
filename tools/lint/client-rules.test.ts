import { expect, test } from 'bun:test';

import * as LintImports from '@tools/testing/lint-imports';

const plugins = ['eslint', 'repo-effect'];

test('UI rules reach named web and native apps without applying to API code', async () => {
  const code = "export const render = (h) => h.p.children('Loading…');";
  expect(
    await LintImports.lint(
      {
        'apps/market-web/src/results.ts': code,
        'apps/market-native/src/app.tsx': code,
        'apps/market-api/src/reply.ts': code,
        'apps/market-web/src/results.test.ts': code,
        'apps/webhook/src/reply.ts': code,
      },
      ['repo-ui'],
    ),
  ).toEqual([
    'apps/market-native/src/app.tsx repo-ui/no-loading-text',
    'apps/market-web/src/results.ts repo-ui/no-loading-text',
  ]);
});

test('a screen that loads its data in an effect fails twice: the effect and the request', async () => {
  expect(
    await LintImports.lint(
      {
        'features/notes/screens/notes-screen.tsx': [
          "import { useEffect, useState } from 'react';",
          'export function NotesScreen() {',
          '  const [notes, setNotes] = useState([]);',
          "  useEffect(() => { fetch('/api/notes').then((r) => r.json()).then(setNotes); }, []);",
          '  return notes.length;',
          '}',
        ].join('\n'),
      },
      plugins,
    ),
  ).toEqual([
    'features/notes/screens/notes-screen.tsx eslint/no-restricted-globals',
    'features/notes/screens/notes-screen.tsx eslint/no-restricted-imports',
  ]);
});

test('application views use Effect UI and cannot import React hooks', async () => {
  expect(
    await LintImports.lint(
      {
        'features/notes/web/note-row.ts':
          "import { useState } from 'react'; export const x = useState;",
        'packages/sync/ui/old.ts': "import { useEffect } from 'react'; export const x = useEffect;",
      },
      plugins,
    ),
  ).toEqual([
    'features/notes/web/note-row.ts eslint/no-restricted-imports',
    'packages/sync/ui/old.ts eslint/no-restricted-imports',
  ]);
});

test('client code never uses the network or device storage, and the sync engine may', async () => {
  expect(
    await LintImports.lint(
      {
        'apps/web/src/save.ts': "window.localStorage.setItem('draft', '1');",
        'features/notes/gate.ts': "export const socket = new WebSocket('wss://x');",
        'packages/notes/contract/notes.ts': "export const ping = () => navigator.sendBeacon('/a');",
        'packages/notes/commands/rename-note.ts': 'export const db = indexedDB;',
        'packages/notes/ui/use-notes.ts': "export const load = () => globalThis.fetch('/a');",
      },
      plugins,
    ),
  ).toEqual([
    'apps/web/src/save.ts eslint/no-restricted-properties',
    'features/notes/gate.ts eslint/no-restricted-globals',
    'packages/notes/commands/rename-note.ts eslint/no-restricted-globals',
    'packages/notes/contract/notes.ts eslint/no-restricted-properties',
    'packages/notes/ui/use-notes.ts eslint/no-restricted-properties',
  ]);
  expect(
    await LintImports.lint(
      {
        'packages/sync/runtime/local-database.ts': 'export const db = indexedDB;',
        'packages/sync/ui/online.ts': "export const ping = () => fetch('/health');",
        'packages/notes/commands/rename-note.server.ts': "export const ping = () => fetch('/a');",
        'apps/api/src/main.ts': "export const ping = () => fetch('/a');",
      },
      plugins,
    ),
  ).toEqual([]);
});

test('client services and portable contracts can use Effect and schemas', async () => {
  expect(
    await LintImports.lint(
      {
        'features/notes/web/note-row.ts':
          "import { Component } from 'effect/ui'; export const x = Component;",
        'packages/notes/ui/note.ts': "import { Schema } from 'effect'; export const x = Schema;",
        'packages/notes/contract/notes.ts':
          "import { Schema } from 'effect'; export const x = Schema;",
      },
      plugins,
    ),
  ).toEqual([]);
});

test('only an edge runs an Effect, and server code fails with tagged errors', async () => {
  expect(
    await LintImports.lint(
      {
        'packages/notes/service/notes.ts': [
          "import { Effect } from 'effect';",
          'export async function rename(id: string) {',
          "  if (!id) { throw new Error('missing'); }",
          '  return Effect.runPromise(Effect.succeed(id));',
          '}',
          'export const wait = () => new Promise((resolve) => setTimeout(resolve, 1));',
        ].join('\n'),
        'packages/notes/commands/rename-note.server.ts':
          'export const run = async () => { throw new Error("x"); };',
        'features/notes/gate.ts':
          "import type { Effect } from 'effect'; declare const E: typeof Effect; export const x = E.runSync;",
      },
      ['repo-effect'],
    ),
  ).toEqual([
    'packages/notes/commands/rename-note.server.ts repo-effect/tagged-errors',
    'packages/notes/commands/rename-note.server.ts repo-effect/tagged-errors',
    'packages/notes/service/notes.ts repo-effect/run-at-edges',
    'packages/notes/service/notes.ts repo-effect/tagged-errors',
    'packages/notes/service/notes.ts repo-effect/tagged-errors',
    'packages/notes/service/notes.ts repo-effect/tagged-errors',
  ]);
  expect(
    await LintImports.lint(
      {
        'packages/sync/runtime/transport.ts':
          "import { Effect } from 'effect'; export const go = () => Effect.runFork(Effect.void);",
        'apps/api/src/main.ts':
          "import { Effect } from 'effect'; export const go = () => Effect.runPromise(Effect.void);",
        'packages/notes/service/notes.test.ts':
          "import { Effect } from 'effect'; export const go = async () => { await Effect.runPromise(Effect.void); throw new Error('x'); };",
        'packages/runtime/package.json': JSON.stringify({ nx: { tags: ['type:tool'] } }),
        'packages/runtime/service/session-queue.ts':
          'export async function next() { throw new Error("x"); }',
      },
      ['repo-effect'],
    ),
  ).toEqual([]);
});

test('only package testing adapters are additional execution edges and production cannot import them', async () => {
  const run =
    "import { Effect } from 'effect'; export const save = () => Effect.runPromise(Effect.void);";
  expect(
    await LintImports.lint(
      {
        'packages/sync/testing/saved-pool.ts': run,
      },
      ['repo-effect'],
    ),
  ).toEqual([]);
  expect(
    await LintImports.lint(
      {
        'packages/notes/ui/testing/helper.ts': run,
        'features/notes/web/testing/helper.ts': run,
        'packages/notes/ui/note.ts':
          "import { save } from '@repo/sync/testing/saved-pool'; export const x = save;",
        'features/notes/model/edit.ts':
          "import { save } from '@repo/sync/testing/saved-pool'; export const x = save;",
        'apps/native/src/main.ts':
          "import { save } from '@repo/sync/testing/saved-pool'; export const x = save;",
      },
      ['repo-effect', 'repo-imports'],
    ),
  ).toEqual([
    'apps/native/src/main.ts testing-imports',
    'features/notes/model/edit.ts testing-imports',
    'features/notes/web/testing/helper.ts repo-effect/run-at-edges',
    'packages/notes/ui/note.ts testing-imports',
    'packages/notes/ui/testing/helper.ts repo-effect/run-at-edges',
  ]);
});
