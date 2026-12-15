import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCreditTopup } from '@/src/gallery-block-credit-topup';

const Demo = Html.component({
  name: 'BlockCreditTopupTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCreditTopup(h)['block-credit-topup'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web credit topup selects packs, toggles auto top-up, changes card, and buys credits', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Reminder credits');
      expect(play.root.text()).toContain('412');
      expect(play.root.text()).toContain('Running low');
      expect(play.root.text()).toContain('Buy 5,500 credits');

      yield* play.click(HtmlLocator.role('radio', { name: /12,000 credits/u }));
      expect(play.root.text()).toContain('Buy 14,000 credits');

      yield* play.click(HtmlLocator.role('button', { name: 'Change' }));
      expect(play.root.text()).toContain('Mastercard ending 4444');

      yield* play.click(HtmlLocator.role('switch'));
      expect(play.root.text()).toContain('Auto top-up is on: 12,000 credits');

      yield* play.click(HtmlLocator.role('button', { name: 'Buy 14,000 credits' }));
      expect(play.root.text()).toContain('Added 14,000 credits for $200.00.');
      expect(play.root.text()).toContain('14,412');
      expect(play.root.text()).toContain('Well stocked');
    }),
  ));
