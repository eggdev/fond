import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { imageGeneration } from '@repo/design-system/ui/native/image-generation';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAgentChat } from '@/src/gallery-agent-chat';

const GalleryInner = Native.component({
  name: 'NativeGalleryAgentChatInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(galleryAgentChat(h)['agent-chat'](), galleryAgentChat(h)['image-generation']()),
});

const GalleryRoot = Native.component({
  name: 'NativeGalleryAgentChatRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => GalleryInner(h, {}) }),
});

const SingleImageInner = Native.component({
  name: 'NativeSingleImageInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => imageGeneration(h, { key: 'native-single-image' }),
});

const SingleImageRoot = Native.component({
  name: 'NativeSingleImageRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => SingleImageInner(h, {}) }),
});

const byLabel = (label: string) =>
  Locator.make(`label=${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native agent chat and image generation render accessible states', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(GalleryRoot, {});
        yield* TestHost.settle;

        expect(play.root.text()).toContain('Compare mint chip to last summer');
        expect(play.root.text()).toContain('Sales History');
        expect(play.root.text()).toContain('Generating image');
        expect(play.root.text()).toContain('Rendering \u00B7 64%');
        expect(play.root.text()).toContain('Image ready');

        for (const label of ['New chat', 'History', 'More options']) {
          expect(play.root.all(byLabel(label))).toHaveLength(0);
        }
        const suppliers = byLabel('Suppliers');
        expect(play.root.get(suppliers).props?.['accessibilityState']).toEqual({ selected: false });
        yield* play.fire(suppliers, 'press');
        yield* TestHost.settle;
        expect(play.root.get(suppliers).props?.['accessibilityState']).toEqual({ selected: true });

        const suggestion = byLabel('Which flavor sold best in June?');
        yield* play.fire(suggestion, 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Which flavor sold best in June?');

        const progressBar = Locator.make('progressbar', (root) =>
          Locator.elements(root).filter(
            (node) => node.props?.['accessibilityRole'] === 'progressbar',
          ),
        );
        expect(play.root.all(progressBar)).toHaveLength(1);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));

test('native image generation transitions shimmer -> progress -> reveal -> regenerate', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(SingleImageRoot, {});
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Generating image');

        yield* play.fire(byLabel('Render'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Rendering \u00B7 35%');

        yield* play.fire(byLabel('Reveal'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Image ready');
        expect(play.root.text()).toContain('Generated');

        yield* play.fire(byLabel('Regenerate'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Generating image');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
