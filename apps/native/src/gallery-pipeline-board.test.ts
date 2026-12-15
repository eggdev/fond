import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryPipelineBoard } from '@/src/gallery-pipeline-board';

/** The first match: the live board comes before the states. */
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((n) => n.props?.['accessibilityLabel'] === label)
      .slice(0, 1),
  );

const Inner = Native.component({
  name: 'NativeGalleryPipelineBoardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryPipelineBoard(h)['pipeline-board'](),
});
const Board = Native.component({
  name: 'NativeGalleryPipelineBoard',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const run = <A>(body: Effect.Effect<A, unknown, never>) =>
  Effect.runPromise(
    Effect.scoped(body as Effect.Effect<A, unknown, never>).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<A, unknown, never>,
  );

test('native pipeline board filters cards and moves one the caller stores', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Board, {});
      yield* TestHost.settle;
      const liveText = () => Locator.textOf(play.root.get(labelled('Sales pipeline')));
      for (const stage of ['To call', 'Called', 'Qualified']) {
        expect(liveText()).toContain(stage);
      }
      yield* play.fire(labelled('Filter cards'), 'input', { value: 'maren' });
      yield* TestHost.settle;
      expect(liveText()).toContain('Maren Voss');
      expect(liveText()).not.toContain('Tobias Kern');
      yield* play.fire(labelled('Clear search'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('List'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('List')).props?.['accessibilityState']).toEqual({
        checked: true,
      });
      yield* play.fire(labelled('Move Maren Voss to Called'), 'press');
      yield* TestHost.settle;
      expect(liveText()).toContain('Maren Voss moved to Called, position 3.');
    }) as never,
  ));

test('native pipeline board shows loading and error, and Retry clears the error', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Board, {});
      yield* TestHost.settle;
      expect(play.root.all(labelled('Loading the pipeline'))).toHaveLength(1);
      expect(play.root.text()).toContain('The pipeline could not load. Check your connection.');
      yield* play.fire(labelled('Retry'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('The pipeline could not load.');
    }) as never,
  ));
