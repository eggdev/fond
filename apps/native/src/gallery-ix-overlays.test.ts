import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxOverlays } from '@/src/gallery-ix-overlays';

const Samples = Native.component({
  name: 'NativeIxOverlaysSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const demos = galleryIxOverlays(h);
    return h.view.children(demos['ix-modal'](), demos['ix-drawer'](), demos['ix-lightbox']());
  },
});

const Root = Native.component({
  name: 'NativeIxOverlaysRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native ix-modal opens and dismisses via close control and Modal onRequestClose', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;

      yield* play.fire(labelled('Book a tour'), 'press');
      yield* play.expect(Locator.text('Pick a time and we will confirm by email.')).toExist();
      yield* play.fire(labelled('Close'), 'press');
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);

      yield* play.fire(labelled('Book a tour'), 'press');
      yield* play.expect(Locator.tag('modal')).toExist();
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);

      yield* play.fire(labelled('Read terms'), 'press');
      yield* play.expect(Locator.text('Community terms')).toExist();
      expect(labelled('Close').all(play.root.container)).toHaveLength(0);
      yield* play.fire(labelled('Got it'), 'press');
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native ix-drawer opens, drags to dismiss, and supports onRequestClose', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;

      yield* play.fire(labelled('Open filters'), 'press');
      yield* play.expect(Locator.text('Narrow the listings')).toExist();

      const panel = Locator.make('ix-drawer panel', (root) =>
        Locator.elements(root).filter((el) => el.props?.['data-slot'] === 'ix-drawer'),
      );
      yield* play.fire(panel, 'pan', { dx: 160, dy: 0, vx: 0.6, vy: 0 });
      yield* play.fire(panel, 'panEnd', { dx: 160, dy: 0, vx: 0.6, vy: 0 });
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);

      yield* play.fire(labelled('Open menu'), 'press');
      yield* play.expect(Locator.text('Menu')).toExist();
      yield* play.fire(labelled('Close menu'), 'press');
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('android'))),
    ),
  );
});

test('native ix-lightbox supports prev, next, zoom, close, and onRequestClose', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;

      yield* play.fire(labelled('Open image'), 'press');
      yield* play.expect(Locator.text('Gradient poster, 800 by 500')).toExist();
      yield* play.expect(Locator.text('1 / 3')).toExist();

      yield* play.fire(labelled('Next image'), 'press');
      yield* play.expect(Locator.text('Nocturne study, 800 by 500')).toExist();
      yield* play.expect(Locator.text('2 / 3')).toExist();

      yield* play.fire(labelled('Previous image'), 'press');
      yield* play.expect(Locator.text('Gradient poster, 800 by 500')).toExist();

      yield* play.fire(labelled('Zoom in'), 'press');
      yield* play.expect(labelled('Zoom out')).toExist();

      yield* play.fire(labelled('Close'), 'press');
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);

      yield* play.fire(labelled('Open image'), 'press');
      yield* play.expect(Locator.tag('modal')).toExist();
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      yield* TestHost.settle;
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
