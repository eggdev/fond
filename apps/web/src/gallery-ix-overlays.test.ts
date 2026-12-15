import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxOverlays } from '@/src/gallery-ix-overlays';

const Samples = Html.component({
  name: 'WebIxOverlaysSamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const demos = galleryIxOverlays(h);
    return h.div.children(demos['ix-modal'](), demos['ix-drawer'](), demos['ix-lightbox']());
  },
});

test('web ix-modal opens, exposes accessible close control, and respects showClose', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Book a tour' }));
        yield* play.expect(Locator.text('Pick a time and we will confirm by email.')).toExist();
        expect(play.root.text()).toContain('tour open');
        yield* play.click(HtmlLocator.role('button', { name: 'Close' }));
        expect(play.root.text()).toContain('tour closed');

        yield* play.click(HtmlLocator.role('button', { name: 'Read terms' }));
        yield* play.expect(Locator.text('Community terms')).toExist();
        expect(
          Locator.all(play.root.container, HtmlLocator.role('button', { name: 'Close' })),
        ).toHaveLength(0);
        yield* play.click(HtmlLocator.role('button', { name: 'Got it' }));
        expect(play.root.text()).toContain('terms closed');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web ix-drawer opens on right and left sides and closes with labelled controls', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Open filters' }));
        yield* play.expect(Locator.text('Narrow the listings')).toExist();
        expect(
          Locator.all(play.root.container, Locator.attr('data-side', 'right')).length,
        ).toBeGreaterThanOrEqual(1);
        yield* play.click(HtmlLocator.role('button', { name: 'Close drawer' }));
        expect(play.root.text()).toContain('filters closed');

        yield* play.click(HtmlLocator.role('button', { name: 'Open menu' }));
        yield* play
          .expect(Locator.text('Tours, applications, payments and maintenance requests.'))
          .toExist();
        expect(
          Locator.all(play.root.container, Locator.attr('data-side', 'left')).length,
        ).toBeGreaterThanOrEqual(1);
        yield* play.click(HtmlLocator.role('button', { name: 'Close menu' }));
        expect(play.root.text()).toContain('menu closed');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web ix-lightbox supports prev, next, zoom toggle, and close navigation', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Open image' }));
        yield* play.expect(Locator.text('Gradient poster, 800 by 500')).toExist();
        expect(play.root.text()).toContain('1 / 3');

        yield* play.click(HtmlLocator.role('button', { name: 'Next image' }));
        yield* play.expect(Locator.text('Nocturne study, 800 by 500')).toExist();
        expect(play.root.text()).toContain('2 / 3');

        yield* play.click(HtmlLocator.role('button', { name: 'Previous image' }));
        yield* play.expect(Locator.text('Gradient poster, 800 by 500')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Zoom in' }));
        yield* play.expect(HtmlLocator.role('button', { name: 'Zoom out' })).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Zoom out' }));
        yield* play.expect(HtmlLocator.role('button', { name: 'Zoom in' })).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Close' }));
        expect(play.root.text()).toContain('viewer closed');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
