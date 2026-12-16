import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryDiffs } from '@/src/gallery-diffs';

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const GallerySamples = Native.component({
  name: 'GalleryDiffSamples',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.view.children(galleryDiffs(h)['diff-table'](), galleryDiffs(h)['file-diff']()),
});

const GalleryRoot = Native.component({
  name: 'GalleryDiffsRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => GallerySamples(h, {}) }),
});

test('native diff samples preserve defaults and support filter, mode, and row interactions', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(GalleryRoot, {});
      expect(play.root.text()).toContain('Rocky Road');
      expect(play.root.text()).toContain('Mint Chip');
      expect(play.root.text()).toContain('Pistachio');
      expect(play.root.text()).toContain('+3');
      expect(play.root.text()).toContain('-1');
      expect(play.root.text()).toContain('cookies.get');
      expect(play.root.text()).not.toContain('Before');

      yield* play.fire(labelled('Changed only'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Mint Chip');
      expect(play.root.text()).toContain('Rocky Road');

      yield* play.fire(labelled('Removed: Rocky Road'), 'press');
      yield* TestHost.settle;
      expect(
        play.root.get(labelled('Removed: Rocky Road')).props?.['accessibilityState'],
      ).toMatchObject({
        selected: true,
      });

      yield* play.fire(labelled('Split'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Before');
      expect(play.root.text()).toContain('After');

      const diffLine = labelled('return localStorage.token;');
      yield* play.fire(diffLine, 'press');
      yield* TestHost.settle;
      expect(play.root.get(diffLine).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });

      yield* play.fire(labelled('Unified'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Before');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
