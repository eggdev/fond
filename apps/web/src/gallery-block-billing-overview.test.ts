import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockBillingOverview } from '@/src/gallery-block-billing-overview';

const Demo = Html.component({
  name: 'BlockBillingOverviewTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockBillingOverview(h)['block-billing-overview'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const textbox = (name: string) => HtmlLocator.role('textbox', { name });

test('web billing overview flags usage near the limit and switches plan', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Near the limit');
      expect(play.root.text()).toContain('Billed monthly, renews Dec 1, 2026');

      yield* play.click(button('See all plans'));
      expect(play.root.get(button('Confirm plan')).attrs).toHaveProperty('disabled');

      yield* play.click(HtmlLocator.role('radio', { name: 'Solo' }));
      yield* play.click(button('Confirm plan'));
      expect(play.root.text()).toContain(
        'Switched to Solo. The new price starts at your next renewal.',
      );
      // On the smallest plan five seats are over the one seat allowed.
      expect(play.root.text()).toContain('Over the limit');
    }),
  ));

test('web billing overview checks the card form before it saves', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Update card'));
      yield* play.fire(HtmlLocator.role('form', { name: 'Update card' }), 'submit');
      expect(play.root.text()).toContain('Enter the card number.');

      yield* play.fire(textbox('Card number'), 'input', { value: '4242 4242 4242 9876' });
      yield* play.fire(textbox('Expiry'), 'input', { value: '13/29' });
      yield* play.fire(HtmlLocator.role('form', { name: 'Update card' }), 'submit');
      expect(play.root.text()).toContain('Enter the expiry as MM/YY.');

      yield* play.fire(textbox('Expiry'), 'input', { value: '11/29' });
      yield* play.fire(HtmlLocator.role('form', { name: 'Update card' }), 'submit');
      expect(play.root.text()).toContain('Card updated.');
      expect(play.root.text()).toContain('•••• 9876');
    }),
  ));
