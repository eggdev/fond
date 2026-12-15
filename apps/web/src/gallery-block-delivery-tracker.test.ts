import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockDeliveryTracker } from '@/src/gallery-block-delivery-tracker';

const Demo = Html.component({
  name: 'BlockDeliveryTrackerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockDeliveryTracker(h)['block-delivery-tracker'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web delivery tracker steps through stages and replays', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Out for delivery');
      expect(play.root.text()).toContain('2:40 pm');

      yield* play.click(button('Play the next update'));
      expect(play.root.text()).toContain('Arriving soon');

      yield* play.click(button('Play the next update'));
      expect(play.root.text()).toContain('Delivered');
      expect(play.root.text()).toContain('Replay from the order');

      yield* play.click(button('Replay from the order'));
      expect(play.root.text()).toContain('Order placed');
    }),
  ));

test('web delivery tracker opens courier contact panel and sends a note', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Contact the courier'));
      expect(play.root.text()).toContain('Dani Hartwell, Swiftway Couriers');

      yield* play.click(button('Call'));
      expect(play.root.text()).toContain('Calling the driver on the depot line.');

      yield* play.click(button('Send note'));
      expect(play.root.text()).toContain('The driver has your note.');
      expect(play.root.text()).toContain('Note sent');
    }),
  ));
