import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCheckoutSummary } from '@/src/gallery-block-checkout-summary';

const Demo = Html.component({
  name: 'BlockCheckoutSummaryTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCheckoutSummary(h)['block-checkout-summary'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web checkout summary applies promo code, removes it, and pays', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Order summary');
      expect(play.root.text()).toContain('$1,505.09');

      const input = HtmlLocator.role('textbox', { name: 'Promo code' });
      const form = HtmlLocator.role('form', { name: 'Apply promo code' });
      yield* play.type(input, 'BADCODE');
      yield* play.fire(form, 'submit');
      expect(play.root.text()).toContain('BADCODE is not a valid code.');

      yield* play.type(input, 'SPRING15');
      yield* play.fire(form, 'submit');
      expect(play.root.text()).toContain('SPRING15 applied, 15% off.');
      expect(play.root.text()).toContain('-$207.36');
      expect(play.root.text()).toContain('$1,279.32');

      yield* play.click(HtmlLocator.role('button', { name: 'Remove' }));
      expect(play.root.text()).toContain('$1,505.09');

      yield* play.click(HtmlLocator.role('button', { name: 'Pay $1,505.09' }));
      expect(play.root.text()).toContain('Payment received');
      expect(play.root.text()).toContain('$1,505.09 charged to Visa •••• 4242.');
    }),
  ));
