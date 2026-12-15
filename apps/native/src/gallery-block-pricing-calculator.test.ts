import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockPricingCalculator } from '@/src/gallery-block-pricing-calculator';

const Inner = Native.component({
  name: 'NativePricingCalculatorInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPricingCalculator(h)['block-pricing-calculator'](),
});

const Root = Native.component({
  name: 'NativePricingCalculatorTest',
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

test('native pricing calculator steps seats, switches billing, and picks a plan', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Pay for the practitioners you have');
      expect(play.root.text()).toContain('12 practitioners');
      expect(play.root.text()).toContain('Practice chosen');

      yield* play.fire(labelled('Choose Group'), 'press');
      expect(play.root.text()).toContain('Group chosen');

      yield* play.fire(labelled('Monthly'), 'press');
      expect(play.root.text()).toContain('Billed every month');

      yield* play.fire(labelled('Use 3 seats'), 'press');
      expect(play.root.text()).toContain('3 practitioners');
      expect(play.root.text()).toContain('Choose Solo');
      expect(play.root.text()).toContain('Group chosen');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
