import { expect, test } from 'bun:test';

import { carousel } from '@repo/design-system/ui/web/carousel';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryCarousel } from '@/src/gallery-carousel';

const Message = UiSchema.TaggedEnum({ Selected: { index: Schema.Number, count: Schema.Number } });
const Root = Html.component({
  name: 'CarouselTest',
  model: Schema.Struct({ index: Schema.Number, count: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ index: 0, count: 0 }),
  update: { Selected: ($, { index, count }) => $.evolve({ index, count }) },
  view: (h, model) =>
    h.div.children(
      carousel(h, {
        key: 'test',
        count: 3,
        label: 'Photos',
        onSelect: ({ index, count }) => Message.Selected({ index, count }),
        view: (c) => [
          c.content().children(['a', 'b', 'c'].map((n) => c.item().key(n).children(n))),
          c.previous(),
          c.next(),
        ],
      }),
      h.p.children(`Selected ${model.index} of ${model.count}`),
    ),
});
const Gallery = Html.component({
  name: 'CarouselGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryCarousel(h).carousel(),
});

const previous = HtmlLocator.role('button', { name: 'Previous slide' });
const next = HtmlLocator.role('button', { name: 'Next slide' });

test('web carousel is a labelled region of slides that buttons move one at a time', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        const disabled = (locator: typeof next) =>
          play.root.get(locator).attrs?.['disabled'] !== undefined;
        const region = play.root.get(HtmlLocator.role('region', { name: 'Photos' }));
        expect(region.attrs?.['aria-roledescription']).toBe('carousel');
        const slides = HtmlLocator.role('group').all(play.root.container);
        expect(slides).toHaveLength(3);
        expect(slides[0]?.attrs).toMatchObject({ 'aria-roledescription': 'slide' });
        expect(disabled(previous)).toBe(true);
        expect(disabled(next)).toBe(false);
        yield* play.click(next);
        expect(play.root.text()).toContain('Selected 1 of 3');
        expect(disabled(previous)).toBe(false);
        yield* play.click(next);
        expect(play.root.text()).toContain('Selected 2 of 3');
        expect(disabled(next)).toBe(true);
        yield* play.click(previous);
        expect(play.root.text()).toContain('Selected 1 of 3');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web carousel gallery moves its controlled carousel from the Go to buttons', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        expect(play.root.text()).toContain('Slide 1 of 3');
        yield* play.click(HtmlLocator.role('button', { name: 'Go to last' }));
        expect(play.root.text()).toContain('Slide 3 of 3');
        yield* play.click(HtmlLocator.role('button', { name: 'Go to first' }));
        expect(play.root.text()).toContain('Slide 1 of 3');
        yield* play.expect(Locator.text('Slide 3')).toExist();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
