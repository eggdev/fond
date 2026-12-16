import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCheckoutSummary } from '@/src/gallery-block-checkout-summary';

const Inner = Native.component({
  name: 'NativeCheckoutSummaryInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCheckoutSummary(h)['block-checkout-summary'](),
});

const Root = Native.component({
  name: 'NativeCheckoutSummaryTest',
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

test('native checkout summary applies promo code and completes payment', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Order summary');
      expect(play.root.text()).toContain('$1,505.09');

      yield* play.fire(labelled('Promo code'), 'input', { value: 'SPRING15' });
      yield* play.fire(labelled('Apply'), 'press');
      expect(play.root.text()).toContain('SPRING15 applied, 15% off.');
      expect(play.root.text()).toContain('$1,279.32');

      yield* play.fire(labelled('Pay $1,279.32'), 'press');
      expect(play.root.text()).toContain('Payment received');
      expect(play.root.text()).toContain('$1,279.32 charged to Visa •••• 4242.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
