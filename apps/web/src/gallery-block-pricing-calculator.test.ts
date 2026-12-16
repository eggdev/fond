import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockPricingCalculator } from '@/src/gallery-block-pricing-calculator';

const Demo = Html.component({
  name: 'BlockPricingCalculatorTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPricingCalculator(h)['block-pricing-calculator'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const radio = (name: string | RegExp) => HtmlLocator.role('radio', { name });

test('web pricing calculator steps seats, switches billing period, and chooses a plan', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Pay for the practitioners you have');
      expect(play.root.text()).toContain('12 practitioners');
      expect(play.root.text()).toContain('Practice chosen');

      yield* play.click(button('Choose Group'));
      expect(play.root.text()).toContain('Group chosen');

      yield* play.click(radio(/Monthly/u));
      expect(play.root.text()).toContain('Billed every month');

      yield* play.click(button('Use 3 seats'));
      expect(play.root.text()).toContain('3 practitioners');
      expect(play.root.text()).toContain('Choose Solo');
      expect(play.root.text()).toContain('Group chosen');

      yield* play.click(button('More practitioners'));
      expect(play.root.text()).toContain('5 practitioners');
    }),
  ));
