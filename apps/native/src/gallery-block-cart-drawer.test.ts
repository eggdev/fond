import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCartDrawer } from '@/src/gallery-block-cart-drawer';

const Inner = Native.component({
  name: 'NativeCartDrawerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCartDrawer(h)['block-cart-drawer'](),
});

const Root = Native.component({
  name: 'NativeCartDrawerTest',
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

test('native cart drawer adds item, opens drawer, applies promo, and checks out', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Front desk shop');
      expect(play.root.text()).toContain('Cart2');

      yield* play.fire(labelled('Add to cart, Check-in tablet stand'), 'press');
      expect(play.root.text()).toContain('Cart3');

      yield* play.fire(labelled('Cart, 3 items'), 'press');
      expect(play.root.text()).toContain('Your cart');
      expect(play.root.text()).toContain('Delivery is free on this order.');
      expect(play.root.text()).toContain('$137.00');

      yield* play.fire(labelled('Promo code'), 'input', { value: 'FERN10' });
      yield* play.fire(labelled('Apply'), 'press');
      expect(play.root.text()).toContain('FERN10');
      expect(play.root.text()).toContain('$123.30');

      yield* play.fire(labelled('Check out'), 'press');
      expect(play.root.text()).toContain('Order FH-5521 placed');

      yield* play.fire(labelled('Keep shopping'), 'press');
      expect(play.root.text()).toContain('Cart0');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
