import { expect, test } from 'bun:test';

import * as LintImports from '@tools/testing/lint-imports';

const cast = 'type Row = { readonly id: string };\nexport const row = JSON.parse("{}") as Row;\n';
const asConst = 'export const kinds = ["a", "b"] as const;\n';

test('product code and repository mappings cannot assert a type, including renamed hosts', async () => {
  expect(
    await LintImports.lint(
      {
        'packages/sync/runtime/pool.ts': cast,
        'packages/notes/ui/use-notes.ts': cast,
        'features/notes/screens/notes-screen.tsx': cast,
        'apps/web/src/main.tsx': cast,
        'apps/api/src/server.ts': cast,
        'apps/portal/src/app.ts': cast,
        'packages/notes/repo/note.ts': cast,
        'packages/notes/contract/notes.ts': asConst,
      },
      ['typescript'],
    ),
  ).toEqual([
    'apps/api/src/server.ts typescript/consistent-type-assertions',
    'apps/portal/src/app.ts typescript/consistent-type-assertions',
    'apps/web/src/main.tsx typescript/consistent-type-assertions',
    'features/notes/screens/notes-screen.tsx typescript/consistent-type-assertions',
    'packages/notes/repo/note.ts typescript/consistent-type-assertions',
    'packages/notes/ui/use-notes.ts typescript/consistent-type-assertions',
    'packages/sync/runtime/pool.ts typescript/consistent-type-assertions',
  ]);
});

test('testing helpers, tests and tooling retain their explicit assertion policy', async () => {
  expect(
    await LintImports.lint(
      {
        'packages/notes/testing/notes.ts': cast,
        'packages/notes/commands/notes-commands.test.ts': cast,
        'tools/check-x.ts': cast,
      },
      ['typescript'],
    ),
  ).toEqual([]);
});

test('application code rejects any, non-null assertions and compiler suppression comments', async () => {
  expect(
    await LintImports.lint(
      {
        'features/notes/model/any.ts': 'export const identity = (value: any) => value;\n',
        'features/notes/model/non-null.ts': 'export const value = [1].at(0)!;\n',
        'features/notes/model/suppression.ts': [
          '// @ts-',
          'expect-error: do not bypass validation\nexport const value: string = 1;\n',
        ].join(''),
      },
      ['typescript'],
    ),
  ).toEqual([
    'features/notes/model/any.ts typescript/no-explicit-any',
    'features/notes/model/non-null.ts typescript/no-non-null-assertion',
    'features/notes/model/suppression.ts typescript/ban-ts-comment',
  ]);
});
