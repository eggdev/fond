import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryGauge } from '@/src/gallery-gauge';

const Gauges = Native.component({
  name: 'GaugeGalleryTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.view.children(galleryGauge(h)['charts-gauge']()),
});
const Root = Native.component({
  name: 'GaugeGalleryTestRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Gauges(h, {}) }),
});
const svgPaths = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root).filter((n) => typeof n.props?.['d'] === 'string');

test('the native gauges write their statistics and redraw the lit notches for each choice', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      for (const text of ['72%', 'Score', '72', 'Load', 'Progress', 'Capacity']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const base = svgPaths(play.root.container).length;
      yield* play.fire(Locator.text('Low'), 'press');
      yield* play.expect(Locator.text('28%')).toExist();
      // Fewer notches are lit at 28 than at 72, and the tracks stay.
      expect(svgPaths(play.root.container).length).toBeLessThan(base);
      yield* play.fire(Locator.text('High'), 'press');
      yield* play.expect(Locator.text('91%')).toExist();
      expect(svgPaths(play.root.container).length).toBeGreaterThan(base);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
