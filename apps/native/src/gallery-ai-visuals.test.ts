import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAiVisuals } from '@/src/gallery-ai-visuals';

const Inner = Native.component({
  name: 'NativeGalleryAiVisualsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      galleryAiVisuals(h).orbs(),
      galleryAiVisuals(h).cursor(),
      galleryAiVisuals(h)['liveline-states'](),
    ),
});

const Gallery = Native.component({
  name: 'NativeGalleryAiVisualsRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native orbs, cursor, and liveline-states render Fabric-safe views and interactive toggles', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Gallery, {});
        yield* TestHost.settle;

        const text = play.root.text();
        expect(text).toContain('Lattice');
        expect(text).toContain('Morph');
        expect(text).toContain('Searching the web…');
        expect(text).toContain('Agent');
        expect(text).toContain('Verified reduced motion');
        expect(text).toContain('showValue');
        expect(text).toContain('Loading…');
        expect(text).toContain('No readings yet');

        const svgs = Locator.make('fabric svg views', (root) =>
          Locator.elements(root).filter((node) => node.tag === 'chartSvg'),
        );
        expect(play.root.all(svgs).length).toBeGreaterThan(25);

        const carets = Locator.make('cursor carets', (root) =>
          Locator.elements(root).filter(
            (node) =>
              typeof node.props?.['testID'] === 'string' &&
              node.props['testID'].startsWith('cursor-caret-'),
          ),
        );
        expect(play.root.all(carets)).toHaveLength(3);

        const toggleLoading = Locator.make('toggle loading button', (root) =>
          Locator.elements(root).filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'button' &&
              node.props?.['accessibilityLabel'] === 'Toggle loading',
          ),
        );
        expect(play.root.all(toggleLoading)).toHaveLength(1);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
