import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockDeliveryTracker } from '@/src/gallery-block-delivery-tracker';

const Inner = Native.component({
  name: 'NativeDeliveryTrackerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockDeliveryTracker(h)['block-delivery-tracker'](),
});

const Root = Native.component({
  name: 'NativeDeliveryTrackerTest',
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

test('native delivery tracker steps through updates and opens courier contact', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Out for delivery');
      expect(play.root.text()).toContain('2:40 pm');

      yield* play.fire(labelled('Play the next update'), 'press');
      expect(play.root.text()).toContain('Arriving soon');

      yield* play.fire(labelled('Play the next update'), 'press');
      expect(play.root.text()).toContain('Delivered');

      yield* play.fire(labelled('Contact the courier'), 'press');
      expect(play.root.text()).toContain('Dani Hartwell, Swiftway Couriers');

      yield* play.fire(labelled('Send note'), 'press');
      expect(play.root.text()).toContain('The driver has your note.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
