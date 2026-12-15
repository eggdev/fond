import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockUsageBilling } from '@/src/gallery-block-usage-billing';

const Demo = Html.component({
  name: 'BlockUsageBillingTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsageBilling(h)['block-usage-billing'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web usage billing upgrades plan, clears over-limit badges, and downloads invoices', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Usage and spend');
      expect(play.root.text()).toContain('Practice plan');
      expect(play.root.text()).toContain('Over the limit');
      expect(play.root.text()).toContain('At this pace you reach the $300 alert around Nov 13.');

      yield* play.click(button('Upgrade to Network'));
      expect(play.root.text()).toContain('Network plan');
      expect(play.root.text()).toContain('You are on Network from the next invoice.');
      expect(play.root.text()).not.toContain('Over the limit');

      yield* play.click(button('Download invoice, Oct 31, 2026'));
      expect(play.root.text()).toContain('Invoice for Oct 31, 2026 is downloading.');
    }),
  ));

test('web usage billing adds and removes spend alerts', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Remove the $300 alert'));
      expect(play.root.text()).toContain('At this pace you reach the $480 alert around Nov 21.');

      yield* play.click(button('Add an alert'));
      expect(play.root.text()).toContain('90% of the budget.');
    }),
  ));
