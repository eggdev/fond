import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryTimeline } from '@/src/gallery-timeline';

const Samples = Html.component({
  name: 'TimelineGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryTimeline(h).timeline(),
});

test('web timeline is a list whose five items name their title, date and description', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        const list = Locator.get(play.root.container, Locator.attr('role', 'list'));
        expect(list.attrs?.['aria-label']).toBe('Order history');
        const labels = Locator.all(play.root.container, Locator.attr('role', 'listitem')).map(
          (node) => node.attrs?.['aria-label'],
        );
        expect(labels).toEqual([
          'Order placed, 9:00 AM, Your order was received.',
          'Upload started, 9:12 AM',
          'Review needed, 9:40 AM, A field is missing.',
          'Rejected, The file could not be read.',
          'Approved, Today',
        ]);
      }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
