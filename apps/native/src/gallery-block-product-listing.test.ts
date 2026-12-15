import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockProductListing } from '@/src/gallery-block-product-listing';

const Inner = Native.component({
  name: 'NativeProductListingInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProductListing(h)['block-product-listing'](),
});

const Root = Native.component({
  name: 'NativeProductListingTest',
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

test('native product listing opens filters, filters by colour, and quick-adds a size', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Staff uniforms');
      expect(play.root.text()).toContain('9 items');

      yield* play.fire(labelled('Filters'), 'press');
      yield* play.fire(labelled('Sand'), 'press');
      expect(play.root.text()).toContain('3 items');
      expect(play.root.text()).toContain('Short consulting coat');

      yield* play.fire(labelled('Quick add Short consulting coat'), 'press');
      yield* play.fire(labelled('Add size M'), 'press');
      expect(play.root.text()).toContain('Added size M');
      yield* TestClock.adjust('1800 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Added size M');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
