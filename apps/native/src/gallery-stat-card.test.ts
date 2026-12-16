import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryStatCard } from '@/src/gallery-stat-card';

const retry = Locator.make('Retry', (root) =>
  Locator.elements(root).filter(
    (node) =>
      node.props?.['accessibilityRole'] === 'button' &&
      node.props?.['accessibilityLabel'] === 'Retry',
  ),
);

const Samples = Native.component({
  name: 'StatCardGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => galleryStatCard(h)['stat-card']() });
const Root = Native.component({
  name: 'StatCardGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

test('native stat card gallery renders the examples and a failed card that retries', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      for (const text of [
        'Total revenue',
        '$45,231.89',
        '+20.1%',
        'from last month',
        'Active residents',
        '2,350',
        '-3.2%',
        'since last week',
        'Occupancy',
        '94%',
        '0.0%',
        'This value could not load. Check your connection.',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
      // Retry on the failed card starts its load again.
      yield* play.fire(retry, 'press');
      yield* TestHost.settle;
      expect(
        play.root.all(Locator.text('This value could not load. Check your connection.')),
      ).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
