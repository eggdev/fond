import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSeatMap } from '@/src/gallery-block-seat-map';

const Inner = Native.component({
  name: 'NativeSeatMapInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSeatMap(h)['block-seat-map'](),
});

const Root = Native.component({
  name: 'NativeSeatMapTest',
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

test('native seat map renders tiers, zooms, and toggles tier selection', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Steady hands: a suturing workshop');
      expect(play.root.text()).toContain('Your seats 0 of 6');

      yield* play.fire(labelled('Front'), 'press');
      expect(play.root.get(labelled('Front')).props?.['accessibilityState']).toEqual({
        selected: true,
      });

      yield* play.fire(labelled('Show the whole hall'), 'press');
      yield* play.fire(labelled('Zoom in'), 'press');
      yield* play.fire(labelled('Front'), 'press');
      expect(play.root.get(labelled('Front')).props?.['accessibilityState']).toEqual({
        selected: false,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
