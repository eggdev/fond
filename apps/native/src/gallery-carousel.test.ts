import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { carousel } from '@repo/design-system/ui/native/carousel';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryCarousel } from '@/src/gallery-carousel';

const Message = UiSchema.TaggedEnum({ Selected: { index: Schema.Number, count: Schema.Number } });
const Inner = Native.component({
  name: 'NativeCarouselInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ index: Schema.Number, count: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ index: 0, count: 0 }),
  update: { Selected: ($, { index, count }) => $.evolve({ index, count }) },
  view: (h, model) =>
    h.view.children(
      carousel(h, {
        key: 'test',
        count: 3,
        onSelect: ({ index, count }) => Message.Selected({ index, count }),
        view: (c) => [
          c
            .content()
            .children(['a', 'b', 'c'].map((n) => c.item().key(n).children(h.text.children(n)))),
          c.previous(),
          c.next(),
        ],
      }),
      h.text.children(`Selected ${model.index} of ${model.count}`),
    ),
});
const Root = Native.component({
  name: 'NativeCarouselRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const Gallery = Native.component({
  name: 'NativeCarouselGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => galleryCarousel(h).carousel() });
const GalleryRoot = Native.component({
  name: 'NativeCarouselGalleryRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Gallery(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const styled = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] === value),
  );
const content = styled('content', 'marginLeft', -16);
const viewport = styled('viewport', 'overflow', 'hidden');
const firstSlide = Locator.make('first slide', (root) =>
  Locator.elements(root)
    .filter((node) => node.props?.['paddingLeft'] === 16)
    .slice(0, 1),
);
type Moved = { transform: { value: [{ translateX: number }]; transition: { config: unknown } } };

test('native carousel buttons move one slide and disable at the ends', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const state = (label: string) => play.root.get(labelled(label)).props?.['accessibilityState'];
      expect(state('Previous slide')).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Next slide'), 'press');
      yield* play.expect(Locator.text('Selected 1 of 3')).toExist();
      yield* play.fire(labelled('Next slide'), 'press');
      yield* play.expect(Locator.text('Selected 2 of 3')).toExist();
      expect(state('Next slide')).toMatchObject({ disabled: true });
      expect(state('Previous slide')).toMatchObject({ disabled: false });
      yield* play.fire(labelled('Previous slide'), 'press');
      yield* play.expect(Locator.text('Selected 1 of 3')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native carousel slides to the next snap and follows a horizontal swipe', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const moved = () => play.root.get(content).props?.['animation'] as Moved;
      yield* play.fire(content, 'layout', { layout: { x: -16, y: 0, width: 336, height: 90 } });
      yield* play.fire(firstSlide, 'layout', { layout: { x: 0, y: 0, width: 336, height: 90 } });
      expect(moved().transform.value).toEqual([{ translateX: 0 }]);
      yield* play.fire(labelled('Next slide'), 'press');
      expect(moved().transform.value).toEqual([{ translateX: -336 }]);
      expect(moved().transform.transition.config).toMatchObject({ type: 'frames' });

      // The content follows the finger at once, then settles on the next slide past half a slide.
      yield* play.fire(viewport, 'pan', { dx: -100, dy: 0, vx: -0.1, vy: 0 });
      expect(moved().transform.value).toEqual([{ translateX: -436 }]);
      expect(moved().transform.transition.config).toBeUndefined();
      yield* play.fire(viewport, 'panEnd', { dx: -200, dy: 0, vx: -0.1, vy: 0 });
      yield* play.expect(Locator.text('Selected 2 of 3')).toExist();
      expect(moved().transform.value).toEqual([{ translateX: -672 }]);

      // A short, slow drag springs back; a cancelled one lets go.
      yield* play.fire(viewport, 'pan', { dx: 60, dy: 0, vx: 0.1, vy: 0 });
      yield* play.fire(viewport, 'panEnd', { dx: 60, dy: 0, vx: 0.1, vy: 0 });
      expect(moved().transform.value).toEqual([{ translateX: -672 }]);
      yield* play.fire(viewport, 'pan', { dx: 150, dy: 0, vx: 0.1, vy: 0 });
      yield* play.fire(viewport, 'panCancel', { dx: 150, dy: 0, vx: 0, vy: 0 });
      expect(moved().transform.value).toEqual([{ translateX: -672 }]);

      // A quick flick back moves one slide however short.
      yield* play.fire(viewport, 'pan', { dx: 30, dy: 0, vx: 0.9, vy: 0 });
      yield* play.fire(viewport, 'panEnd', { dx: 30, dy: 0, vx: 0.9, vy: 0 });
      yield* play.expect(Locator.text('Selected 1 of 3')).toExist();
      expect(moved().transform.value).toEqual([{ translateX: -336 }]);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native carousel gallery moves its controlled carousel and dims the other slides', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(GalleryRoot, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Slide 1 of 3')).toExist();
      yield* play.fire(labelled('Go to last'), 'press');
      yield* play.expect(Locator.text('Slide 3 of 3')).toExist();
      const dimmed = Locator.make('dimmed slide', (root) =>
        Locator.elements(root).filter(
          (node) => node.props?.['paddingLeft'] === 16 && node.props['opacity'] === 0.4,
        ),
      );
      expect(dimmed.all(play.root.container)).toHaveLength(2);
      yield* play.fire(labelled('Go to first'), 'press');
      yield* play.expect(Locator.text('Slide 1 of 3')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
