import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dir, '../..');
async function lint(file: string, source: string) {
  const folder = await mkdtemp(path.join(tmpdir(), 'feature-policy-'));
  try {
    const config = path.join(folder, 'lint.json');
    await writeFile(
      config,
      JSON.stringify({
        plugins: [],
        jsPlugins: [
          { name: 'repo-features', specifier: path.join(import.meta.dir, 'feature-policy.mjs') },
        ],
        rules: { 'repo-features/shared-logic': 'error', 'repo-features/shared-routes': 'error' },
      }),
    );
    const target = path.join(folder, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, source);
    const run = Bun.spawnSync([
      path.join(root, 'node_modules/.bin/oxlint'),
      '-c',
      config,
      '--format',
      'json',
      target,
    ]);
    return JSON.parse(run.stdout.toString())
      .diagnostics.filter((item: { code: string }) => item.code.startsWith('repo-features('))
      .map((item: { message: string }) => item.message);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const shared = `import { Html, HtmlCommand } from 'effect/ui/html';
import { definition, logicWith } from '@features/orders/model/editor';
export const Editor = Html.component(definition).make({ ...logicWith(HtmlCommand.blur), view: (h) => h.div });`;

test('platform views consume shared logic and may adapt real host commands', async () => {
  expect(await lint('features/orders/web/editor.ts', shared)).toEqual([]);
  expect(
    await lint(
      'features/orders/native/editor.ts',
      `
    import * as Native from '@effect/ui-native/Native';
    import { definition, logic } from '@features/orders/model/editor';
    export const Editor = Native.component({ ...definition, reads: nativeReads }).make({ ...logic, view: (h) => h.text });
  `,
    ),
  ).toEqual([]);
});

test('a platform view cannot redefine the feature Model or update', async () => {
  expect(
    await lint(
      'features/orders/web/editor.ts',
      `
    import { Html } from 'effect/ui/html';
    import { definition, logic } from '@features/orders/model/editor';
    export const Editor = Html.component({ ...definition, model: Other }).make({ ...logic, update: () => null, view: (h) => h.div });
  `,
    ),
  ).toHaveLength(2);
  expect(
    await lint(
      'features/orders/native/editor.ts',
      `
    import { component as define } from '@effect/ui-native/Native';
    const Editor = define({ name: 'Editor', model: Other }).make({ init: () => null, update: () => null, view: (h) => h.text });
  `,
    ),
  ).not.toEqual([]);
});

test('aliased service imports and durable commands remain outside platform views', async () => {
  for (const source of [
    "import { Command as Write } from 'effect/ui';",
    "import * as Query from 'effect/ui/Query';",
    "import { Effect as E } from 'effect';",
    "import { submit } from '@repo/orders/commands/submit';",
    "import { ClientSync } from '@repo/sync/ui/client';",
  ]) {
    expect(await lint('features/orders/web/editor.ts', source)).not.toEqual([]);
  }
});

test('explicit presentation components can own local focus or drawer state', async () => {
  const source = `import { Html } from 'effect/ui/html';
    import { UiSchema } from 'effect/ui';
    import { Schema } from 'effect';
    const Message = UiSchema.TaggedEnum({ Toggled: {} });
    export const Drawer = Html.component({ name: 'Drawer', model: Schema.Boolean, message: Message }).make({
      init: () => false, update: { Toggled: ($) => $.set(!$.model) }, view: (h) => h.div,
    });`;
  expect(await lint('features/orders/web/presentation/drawer.ts', source)).toEqual([]);
  expect(
    await lint(
      'features/orders/web/presentation/drawer.ts',
      `${source}\nimport { Query } from 'effect/ui';`,
    ),
  ).not.toEqual([]);
});

test('shared modules and behavioral tests remain unrestricted by the view ownership rule', async () => {
  const source = "import { Command } from 'effect/ui'; import { Effect, Schema } from 'effect';";
  expect(await lint('features/orders/model/editor.ts', source)).toEqual([]);
  expect(await lint('features/orders/native/editor.test.ts', source)).toEqual([]);
});

test('route schemas have one shared application owner rather than platform copies', async () => {
  const source = "import { Route as R } from 'effect/ui'; export const Routes = R.union({});";
  expect(await lint('apps/web/src/routes.ts', source)).toHaveLength(1);
  expect(await lint('apps/native/src/routes.ts', source)).toHaveLength(1);
  expect(await lint('packages/application/ui/routes.ts', source)).toEqual([]);
  expect(await lint('apps/web/src/routes.test.ts', source)).toEqual([]);
});

test('shared route ownership follows namespace and direct factory aliases', async () => {
  for (const source of [
    "import * as UI from 'effect/ui'; export const Routes = UI.Route.union({});",
    "import * as R from 'effect/ui/Route'; export const Routes = R.union({});",
    "import { union as routes } from 'effect/ui/Route'; export const Routes = routes({});",
  ]) {
    expect(await lint('apps/native/src/app.ts', source)).toHaveLength(1);
  }
});

test('route ownership follows Effect UI route factories in renamed apps', async () => {
  for (const app of ['site', 'phone', 'desktop']) {
    expect(
      await lint(
        `apps/${app}/src/routes.ts`,
        "import { Route } from 'effect/ui'; export const Routes = Route.union({});",
      ),
    ).toHaveLength(1);
    expect(
      await lint(
        `apps/${app}/src/routes.ts`,
        "import { Router } from 'effect/ui'; const route = SharedRoute.Home(); router.push(route);",
      ),
    ).toEqual([]);
    expect(
      await lint(
        `apps/${app}/src/data.ts`,
        "import { Schema } from 'effect'; const Data = Schema.Union([Schema.String, Schema.Number]);",
      ),
    ).toEqual([]);
  }
});
