import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockProductListing } from '@/src/gallery-block-product-listing';

const Demo = Html.component({
  name: 'BlockProductListingTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProductListing(h)['block-product-listing'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web product listing filters by colour and stock and quick-adds a size', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Staff uniforms');
      expect(play.root.text()).toContain('9\u00A0items');

      yield* play.click(HtmlLocator.role('checkbox', { name: 'Sand' }));
      expect(play.root.text()).toContain('Short consulting coat');
      expect(play.root.text()).toContain('Long-shift support socks');
      expect(play.root.text()).toContain('Long clinic coat');
      expect(play.root.text()).not.toContain('Everyday scrub top');

      yield* play.click(HtmlLocator.role('button', { name: 'Quick add Short consulting coat' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Add size M' }));
      expect(play.root.text()).toContain('Added Short consulting coat, size M, to the bag.');
      yield* TestClock.adjust('1800 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Added size M');
    }),
  ));
