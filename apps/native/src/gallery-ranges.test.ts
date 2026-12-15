import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryRanges } from '@/src/gallery-ranges';

const Demo = Native.component({
  name: 'RangeSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const demos = galleryRanges(h);
    return h.view.children(
      demos.slider(),
      demos.rating(),
      demos.progress(),
      demos['ix-slider-detents'](),
    );
  },
});
const Root = Native.component({
  name: 'RangeSampleRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Demo(h, {}) }),
});
const label = (name: string) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === name),
  );
const parentOf = (name: string) =>
  Locator.make(`${name} track`, (root) =>
    Locator.elements(root).filter((node) =>
      node.children?.some((child) => child.props?.['accessibilityLabel'] === name),
    ),
  );
test('native range gestures snap, commit and expose accessibility adjustments', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(label('Controlled'), 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Value: 50')).toExist();
      const low = label('Range Minimum');
      yield* play.fire(low, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Range: 30, 75 (committed 30,75)')).toExist();
      const track = parentOf('Range Maximum');
      yield* play.fire(track, 'layout', { layout: { x: 0, y: 0, width: 220, height: 32 } });
      yield* play.fire(track, 'pointerDown', { offsetX: 160, offsetY: 16 });
      yield* play.fire(track, 'pointerMove', { offsetX: 190, offsetY: 16 });
      yield* play.fire(track, 'pointerUp', { offsetX: 190, offsetY: 16 });
      yield* play.expect(Locator.text('Range: 30, 90 (committed 30,90)')).toExist();
      const detent = label('Monthly budget');
      const detentTrack = parentOf('Monthly budget');
      yield* play.fire(detentTrack, 'layout', { layout: { x: 0, y: 0, width: 258, height: 32 } });
      yield* play.fire(detentTrack, 'pointerDown', { offsetX: 163, offsetY: 16 });
      yield* play.fire(detentTrack, 'pointerUp', { offsetX: 163, offsetY: 16 });
      expect(play.root.get(detent).props?.['accessibilityValue']).toMatchObject({
        now: 2400,
        text: '$2,400',
      });
      yield* play.fire(label('Advance'), 'press');
      expect(play.root.get(label('Progress')).props?.['accessibilityValue']).toMatchObject({
        now: 58,
      });
      yield* play.fire(label('Reset'), 'press');
      expect(play.root.get(label('Progress')).props?.['accessibilityValue']).toMatchObject({
        now: 0,
      });
      const fourStars = Locator.make('editable four stars', (root) =>
        label('4 stars').all(root).slice(0, 1),
      );
      yield* play.fire(fourStars, 'press');
      expect(play.root.get(fourStars).props?.['accessibilityState']).toMatchObject({
        checked: true,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
