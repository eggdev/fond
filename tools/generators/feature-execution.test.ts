import { expect, test } from 'bun:test';
import { symlink } from 'node:fs/promises';
import path from 'node:path';

import * as Generator from '@tools/generators/feature/generator';
import * as Workspace from '@tools/generators/testing/workspace';

const model = `import { Command, Component, Query, UiSchema } from 'effect/ui';
import { Effect, Layer, Schema, Stream } from 'effect';
export const ProofMessage = UiSchema.TaggedEnum({ Clicked: {}, Completed: { value: Schema.Number } });
class Change extends Command.Service<Change>()('proof/Change', { args: {}, success: ProofMessage }) {
  static readonly layer = this.toLayer(Effect.succeed(() => Effect.succeed(ProofMessage.Completed({ value: 1 }))));
}
class Info extends Query.StreamService<Info>()('proof/Info', { success: Schema.String }) {
  static readonly layer = this.toLayer(Effect.succeed(() => Stream.succeed('From query')));
}
export const proofDefinition = { name: 'ProofScreen', model: Schema.Struct({ value: Schema.Number }), message: ProofMessage,
  queries: { info: { query: Info, args: () => ({}) } } };
const Definition = Component.define(proofDefinition);
export const proofLogic = { init: Definition.init(() => ({ value: 0 })), update: {
  Clicked: Definition.update('Clicked', ($) => $.run(Change.make({}))),
  Completed: Definition.update('Completed', ($, { value }) => $.evolve({ value })),
} };
export const proofLayers = Layer.merge(Info.layer, Change.layer);`;

const proof = `import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { NativeThemeProvider } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { expect, test } from 'vitest';
import { ProofScreen as Web } from '@features/proof/web/proof-screen';
import { ProofScreen as Device } from '@features/proof/native/proof-screen';
const Root = Native.component({ name: 'Root', model: Schema.Null, message: Schema.Never }).make({
  init: () => null, update: ($) => $.model, view: (h) => NativeThemeProvider(h, { view: () => Device(h, {}) }),
});
test('generated HTML view executes shared initialization, query, message, command and update', async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const play = yield* HtmlPlay.make(Web, {});
    yield* play.expect(Locator.text('0', { exact: true })).toExist();
    yield* play.expect(Locator.text('From query', { exact: true })).toExist();
    yield* play.click(HtmlLocator.role('button', { name: 'Increment' }));
    yield* play.expect(Locator.text('1', { exact: true })).toExist();
  })).pipe(Effect.provide(TestHost.layer())));
});
test('generated native view executes that same initialization, query, message, command and update', async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const play = yield* Play.make(Root, {});
    yield* play.expect(Locator.text('0', { exact: true })).toExist();
    yield* play.expect(Locator.text('From query', { exact: true })).toExist();
    yield* play.fire(Locator.text('Increment', { exact: true }), 'press', {});
    yield* play.expect(Locator.text('1', { exact: true })).toExist();
  })).pipe(Effect.provide(Layer.merge(TestHost.layer(), TestDevice.layer('ios')))));
});`;

test('a generated feature extends its shared behavior once and executes on both hosts', async () => {
  const tree = await Workspace.workspace();
  Generator.addFeature(tree, { name: 'proof' });
  tree.write('features/proof/model/proof.ts', model);
  tree.write('features/proof/native/proof-screen.test.ts', proof);
  for (const platform of ['web', 'native']) {
    const file = `features/proof/${platform}/proof-screen.ts`;
    const source = tree.read(file, 'utf-8') ?? '';
    const imports = `import { Component } from 'effect/ui';\nimport { AsyncResult } from 'effect/reactivity';\nimport { ProofMessage, proofLayers } from '@features/proof/model/proof';\nimport { button } from '@repo/design-system/ui/${platform}/button';\n`;
    const platformImports =
      platform === 'native' ? `import { text } from '@repo/design-system/ui/native/text';\n` : '';
    const additions =
      platform === 'web'
        ? `button(h, { label: 'Increment', onPress: ProofMessage.Clicked() }), h.p.children(String(model.value)), AsyncResult.match(h.queries.info, { onInitial: () => null, onFailure: () => null, onSuccess: ({ value }) => h.p.children(value) })`
        : `button(h, { label: 'Increment', onPress: ProofMessage.Clicked() }), text(h).children(String(model.value)), AsyncResult.match(h.queries.info, { onInitial: () => null, onFailure: () => null, onSuccess: ({ value }) => text(h).children(value) })`;
    tree.write(
      file,
      imports +
        platformImports +
        source
          .replace('view: (h) =>', 'view: (h, model) =>')
          .replace(".children('Proof'))", ".children('Proof'), " + additions + ')')
          .replace(/\}\);\s*$/u, '}).pipe(Component.provide(proofLayers));\n'),
    );
  }
  await Workspace.inFolder(
    tree,
    async (folder) => {
      await symlink(path.join(Workspace.root, 'node_modules'), path.join(folder, 'node_modules'));
      for (const name of ['design-system', 'sync']) {
        await symlink(
          path.join(Workspace.root, 'packages', name),
          path.join(folder, 'packages', name),
        );
      }
      const run = Bun.spawnSync(
        [
          path.join(Workspace.root, 'node_modules/.bin/vitest'),
          'run',
          '--config',
          path.join(folder, 'features/proof/vitest.config.ts'),
        ],
        { cwd: Workspace.root },
      );
      expect({
        code: run.exitCode,
        output: run.stdout.toString() + run.stderr.toString(),
      }).toMatchObject({ code: 0 });
    },
    path.join(Workspace.root, '.data'),
  );
}, 60_000);
