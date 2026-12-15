import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryTimeline } from '@/src/gallery-timeline';

const Samples = Native.component({
  name: 'TimelineSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryTimeline(h).timeline(),
});
const Root = Native.component({
  name: 'TimelineRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

test('native timeline exposes all five event labels', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const labels = Locator.elements(play.root.container)
        .map((n) => n.props?.['accessibilityLabel'])
        .filter((value) => typeof value === 'string');
      expect(labels).toEqual(
        expect.arrayContaining([
          'Order placed, 9:00 AM, Your order was received.',
          'Review needed, 9:40 AM, A field is missing.',
          'Rejected, The file could not be read.',
          'Upload started, 9:12 AM',
          'Approved, Today',
        ]),
      );
      // Native cannot draw the web ring outside a marker, so each keeps a 2-point border.
      const markers = Locator.elements(play.root.container).filter(
        (n) => n.props?.['borderWidth'] === 2,
      );
      expect(markers).toHaveLength(5);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
