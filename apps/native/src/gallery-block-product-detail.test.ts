import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockProductDetail } from '@/src/gallery-block-product-detail';

const Inner = Native.component({
  name: 'NativeProductDetailInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProductDetail(h)['block-product-detail'](),
});

const Root = Native.component({
  name: 'NativeProductDetailTest',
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

test('native product detail switches slides, picks finish and size, updates qty, and adds to bag', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Willow treatment stool');
      expect(play.root.text()).toContain('1 of 4');

      yield* play.fire(labelled('The stool from the side, seat lowered'), 'press');
      expect(play.root.text()).toContain('2 of 4');

      yield* play.fire(labelled('Sand'), 'press');
      expect(play.root.text()).toContain('Finish Sand');

      yield* play.fire(labelled('Tall, 56 to 76 cm seat'), 'press');
      expect(play.root.text()).toContain('$290');

      yield* play.fire(labelled('One more'), 'press');
      expect(play.root.text()).toContain('Add to bag, $580');

      yield* play.fire(labelled('Add to bag'), 'press');
      expect(play.root.text()).toContain('Added to bag');
      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Added to bag');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
