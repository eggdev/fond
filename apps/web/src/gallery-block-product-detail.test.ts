import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockProductDetail } from '@/src/gallery-block-product-detail';

const Demo = Html.component({
  name: 'BlockProductDetailTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProductDetail(h)['block-product-detail'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web product detail switches slides, selects finish and size, updates qty, and adds to bag', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Willow treatment stool');
      expect(play.root.text()).toContain('1 of 4');

      yield* play.click(
        HtmlLocator.role('button', { name: 'The stool from the side, seat lowered' }),
      );
      expect(play.root.text()).toContain('2 of 4');

      yield* play.click(HtmlLocator.role('radio', { name: 'Sand' }));
      expect(play.root.text()).toContain('Finish Sand');

      yield* play.click(HtmlLocator.role('radio', { name: 'Tall, 56 to 76 cm seat, $290' }));
      expect(play.root.text()).toContain('$290');

      yield* play.click(HtmlLocator.role('button', { name: 'One more' }));
      expect(play.root.text()).toContain('Add to bag, $580');

      yield* play.click(HtmlLocator.role('button', { name: /Add to bag/u }));
      expect(play.root.text()).toContain(
        'Added 2 Willow treatment stool in Sand, Tall, to the bag.',
      );
      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Added to bag');
    }),
  ));
