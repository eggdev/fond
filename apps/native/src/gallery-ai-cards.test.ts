import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAiCards } from '@/src/gallery-ai-cards';

const Inner = Native.component({
  name: 'NativeGalleryAiCardsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const cards = galleryAiCards(h);
    return h.view.children(
      cards['approval-card'](),
      cards['recommendation-card'](),
      cards['fine-tune-card'](),
    );
  },
});

const Gallery = Native.component({
  name: 'NativeGalleryAiCardsRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const byLabel = (label: string) =>
  Locator.make(`accessibilityLabel=${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native ai cards render accessible controls and handle interactions', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Gallery, {});
        yield* TestHost.settle;

        expect(play.root.text()).toContain('How many flavors should we launch?');
        expect(play.root.text()).toContain('Want me to place this restock order?');
        expect(play.root.text()).toContain('Flavor card');

        expect(play.root.get(byLabel('Five (full case)')).props?.['accessibilityRole']).toBe(
          'radio',
        );
        expect(play.root.get(byLabel('Accept')).props?.['accessibilityRole']).toBe('button');
        expect(play.root.get(byLabel('grid layout')).props?.['accessibilityRole']).toBe('tab');
        expect(play.root.get(byLabel('W')).props?.['accessibilityRole']).toBe('adjustable');
        expect(play.root.get(byLabel('Apply')).props?.['accessibilityRole']).toBe('button');
        expect(play.root.get(byLabel('Reset')).props?.['accessibilityRole']).toBe('button');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
