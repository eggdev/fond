import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCheckoutLive } from '@/src/gallery-block-checkout-live';

const Inner = Native.component({
  name: 'NativeCheckoutLiveInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCheckoutLive(h)['block-checkout-live'](),
});

const Root = Native.component({
  name: 'NativeCheckoutLiveTest',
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

test('native checkout live switches period, applies coupon, and pays', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Practice plan');
      expect(play.root.text()).toContain('$2,625.70');

      yield* play.fire(labelled('Monthly'), 'press');
      expect(play.root.text()).toContain('$260.28');

      yield* play.fire(labelled('Add a coupon'), 'press');
      yield* play.fire(labelled('Coupon code'), 'input', { value: 'WELCOME10' });
      yield* play.fire(labelled('Apply'), 'press');
      expect(play.root.text()).toContain('WELCOME10 applied, 10% off');
      expect(play.root.text()).toContain('$234.25');

      yield* play.fire(labelled('Pay $234.25'), 'press');
      expect(play.root.text()).toContain('Payment received');
      expect(play.root.text()).toContain('Receipt sent to accounts@harbourstreet.example');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
