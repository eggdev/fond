import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockWalletCard } from '@/src/gallery-block-wallet-card';

const Demo = Html.component({
  name: 'BlockWalletCardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWalletCard(h)['block-wallet-card'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web wallet card switches ranges and hides or reveals the balance', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Harbour Street');
      expect(play.root.text()).toContain('$18,420.55');
      expect(play.root.text()).toContain('6.2%');
      expect(play.root.text()).toContain('last month');

      yield* play.click(HtmlLocator.role('radio', { name: 'Year' }));
      expect(play.root.text()).toContain('24.8%');
      expect(play.root.text()).toContain('last year');

      yield* play.click(button('Hide balance'));
      expect(play.root.text()).toContain('$•••••••');
      expect(play.root.text()).not.toContain('$18,420.55');

      yield* play.click(button('Show balance'));
      expect(play.root.text()).toContain('$18,420.55');
    }),
  ));

test('web wallet card deposits money, rejects overdrafts and expands activity', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Send'));
      const amount = HtmlLocator.role('textbox');
      yield* play.fire(amount, 'input', { value: '99999' });
      expect(play.root.text()).toContain('That is more than the available balance.');
      expect(play.root.get(button('Confirm')).attrs).toHaveProperty('disabled');

      yield* play.click(button('Deposit'));
      yield* play.fire(amount, 'input', { value: '250' });
      yield* play.fire(HtmlLocator.role('form', { name: 'Deposit money' }), 'submit');
      expect(play.root.text()).toContain('$18,670.55');
      expect(play.root.text()).toContain('Deposit: $250.00');

      expect(play.root.text()).not.toContain('Harbour Street rent');
      yield* play.click(button('View all'));
      expect(play.root.text()).toContain('Harbour Street rent');
    }),
  ));
