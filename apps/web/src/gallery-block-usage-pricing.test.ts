import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockUsagePricing } from '@/src/gallery-block-usage-pricing';

const Demo = Html.component({
  name: 'BlockUsagePricingTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsagePricing(h)['block-usage-pricing'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web usage pricing opens on Practice and applies the 20% yearly discount', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Find your Fernhill plan');
      expect(play.root.text()).toContain('Recommended: Practice');
      expect(play.root.text()).toContain('$144.00');
      expect(play.root.text()).toContain('Start a free trial of Practice');

      yield* play.click(HtmlLocator.role('radio', { name: /Yearly/u }));
      expect(play.root.text()).toContain('Yearly billing, 20% off seats');
      expect(play.root.text()).toContain('-$28.80');
      expect(play.root.text()).toContain('$115.20');
      expect(play.root.text()).toContain('a month, billed yearly');
    }),
  ));

test('web usage pricing changes plan when practitioners and bookings move', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const seatsSlider = HtmlLocator.role('slider', { name: 'Practitioners' });
      const bookingsSlider = HtmlLocator.role('slider', { name: 'Bookings a month' });

      yield* play.fire(seatsSlider, 'keydown', { key: 'Home' });
      yield* play.fire(bookingsSlider, 'keydown', { key: 'Home' });
      expect(play.root.text()).toContain('Recommended: Solo');
      expect(play.root.text()).toContain('Solo covers your team and every booking.');
      expect(play.root.text()).toContain('$14.00');

      yield* play.fire(seatsSlider, 'keydown', { key: 'End' });
      expect(play.root.text()).toContain('Recommended: Group');
      expect(play.root.text()).toContain('Reports across clinics');
      expect(play.root.text()).toContain('Start a free trial of Group');
    }),
  ));
