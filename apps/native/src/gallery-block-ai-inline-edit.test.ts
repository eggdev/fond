import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAiInlineEdit } from '@/src/gallery-block-ai-inline-edit';

const Inner = Native.component({
  name: 'NativeInlineEditInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiInlineEdit(h)['block-ai-inline-edit'](),
});
const Root = Native.component({
  name: 'NativeInlineEditTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

const exact = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native inline edit selects a sentence by tap, rewrites it, accepts and undoes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Select a sentence');
      yield* play.fire(labelled('Sentence 2'), 'press');
      expect(play.root.text()).toContain('In sentence 2 of 6');

      yield* play.fire(labelled('Rewrite'), 'press');
      yield* play.fire(labelled('Make it shorter'), 'press');
      expect(play.root.text()).toContain('Rewriting 1 sentence');
      yield* TestClock.adjust('600 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('The fee always applies.');

      yield* play.fire(exact('Accept the change'), 'press');
      expect(play.root.text()).toContain('1 sentence rewritten');

      yield* play.fire(exact('Undo the rewrite'), 'press');
      expect(play.root.text()).toContain('This fee is non-negotiable');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native inline edit widens the selection with a tap on the next sentence', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Sentence 1'), 'press');
      yield* play.fire(labelled('Sentence 2'), 'press');
      yield* play.fire(labelled('Rewrite'), 'press');
      yield* play.fire(labelled('Make it clearer'), 'press');
      expect(play.root.text()).toContain('Rewriting 2 sentences');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
