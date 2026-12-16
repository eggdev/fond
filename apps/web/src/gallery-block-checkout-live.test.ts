import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCheckoutLive } from '@/src/gallery-block-checkout-live';

const Demo = Html.component({
  name: 'BlockCheckoutLiveTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCheckoutLive(h)['block-checkout-live'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web checkout live updates order summary across plan, period, coupon, and payment', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Practice plan');
      expect(play.root.text()).toContain('8 seats at $19.20 for 12 months');
      expect(play.root.text()).toContain('$2,625.70');

      yield* play.click(HtmlLocator.role('button', { name: 'Monthly' }));
      expect(play.root.text()).toContain('8 seats at $24.00 for 1 month');
      expect(play.root.text()).toContain('$260.28');

      yield* play.click(HtmlLocator.role('button', { name: 'Add a coupon' }));
      yield* play.type(HtmlLocator.role('textbox', { name: 'Coupon code' }), 'WELCOME10');
      yield* play.fire(HtmlLocator.role('form', { name: 'Apply coupon' }), 'submit');
      expect(play.root.text()).toContain('WELCOME10 applied, 10% off');
      expect(play.root.text()).toContain('$234.25');

      yield* play.click(HtmlLocator.role('button', { name: 'Pay $234.25' }));
      expect(play.root.text()).toContain('Payment received');
      expect(play.root.text()).toContain('Receipt sent to accounts@harbourstreet.example');

      yield* play.click(HtmlLocator.role('button', { name: 'Start a new order' }));
      expect(play.root.text()).toContain('Or pay with a saved card');
    }),
  ));
