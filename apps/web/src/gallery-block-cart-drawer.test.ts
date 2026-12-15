import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCartDrawer } from '@/src/gallery-block-cart-drawer';

const Demo = Html.component({
  name: 'BlockCartDrawerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCartDrawer(h)['block-cart-drawer'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web cart drawer adds items, opens cart, applies promo code, and checks out', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Front desk shop');
      expect(play.root.text()).toContain('Cart2');

      yield* play.click(HtmlLocator.role('button', { name: 'Add to cart, Check-in tablet stand' }));
      expect(play.root.text()).toContain('Cart3');

      yield* play.click(HtmlLocator.role('button', { name: /Cart/u }));
      expect(play.root.text()).toContain('Your cart');
      expect(play.root.text()).toContain('Delivery is free on this order.');
      expect(play.root.text()).toContain('$137.00');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Promo code' }), 'FERN10');
      yield* play.fire(HtmlLocator.role('form', { name: 'Apply promo code' }), 'submit');
      expect(play.root.text()).toContain('FERN10');
      expect(play.root.text()).toContain('-$13.70');
      expect(play.root.text()).toContain('$123.30');

      yield* play.click(HtmlLocator.role('button', { name: 'Check out' }));
      expect(play.root.text()).toContain('Order FH-5521 placed');

      yield* play.click(HtmlLocator.role('button', { name: 'Keep shopping' }));
      expect(play.root.text()).toContain('Cart0');
    }),
  ));
