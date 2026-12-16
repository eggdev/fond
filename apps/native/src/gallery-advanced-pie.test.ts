import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAdvancedPie } from '@/src/gallery-advanced-pie';

const Samples = (name: 'charts-pie' | 'charts-pie-center') =>
  Native.component({
    name: `AdvancedPieGallery-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAdvancedPie(h)[name](),
  });
const Root = (name: 'charts-pie' | 'charts-pie-center') =>
  Native.component({
    name: `AdvancedPieGalleryTest-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(name)(h, {}) }),
  });
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native charts-pie shares one selection between the donut, the pie and the legend', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('charts-pie'), {});
      for (const text of ['#1,040', 'Total', 'Chrome', '420', 'Other', '60']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const donut = byLabel('Browser share');
      yield* play.fire(donut, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('#420')).toExist();
      expect(play.root.get(donut).props?.['accessibilityValue']).toEqual({ text: 'Chrome: 420' });
      yield* play.fire(byLabel('Safari: 260'), 'press');
      yield* play.expect(Locator.text('#260')).toExist();
      yield* play.fire(byLabel('Safari: 260'), 'press');
      yield* play.expect(Locator.text('#1,040')).toExist();
      yield* play.fire(Locator.text('Shuffle'), 'press');
      yield* play.expect(Locator.text('#1,030')).toExist();
      yield* play.expect(Locator.text('250')).toExist();
      expect(() => play.root.get(Locator.text('420'))).toThrow();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('native charts-pie-center shows the selected slice in the hole and keeps the stat cards', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('charts-pie-center'), {});
      for (const text of ['Total', '$1080', 'Revenue', 'Collected', '$1,080', '1,080 USD']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const donut = byLabel('Revenue by category');
      yield* play.fire(donut, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('$620')).toExist();
      expect(play.root.get(donut).props?.['accessibilityValue']).toEqual({ text: 'Rent: 620' });
      yield* play.fire(Locator.text('Shuffle'), 'press');
      yield* play.expect(Locator.text('$380')).toExist();
      yield* play.expect(Locator.text('1,080 USD')).toExist();
      expect(() => play.root.get(Locator.text('$620'))).toThrow();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
