import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockSmallMultiples } from '@/src/gallery-block-small-multiples';

const Demo = Html.component({
  name: 'BlockSmallMultiplesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSmallMultiples(h)['block-small-multiples'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('web small multiples sorts, toggles scale and steps weeks', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings by clinic');
      expect(play.root.text()).toContain('Latest week Oct 26');
      expect(play.root.text()).toContain('Total2,270');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Shared scale' })));
      expect(play.root.text()).toContain('594');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Name' })));
      expect(play.root.text()).toContain('Castle Hill');

      yield* play.keydown(
        HtmlLocator.role('application', {
          name: 'Weekly bookings at eight clinics. Use the arrow keys to move a week in every chart.',
        }),
        'ArrowLeft',
      );
      expect(play.root.text()).toContain('Week of Oct 19');
      expect(play.root.text()).toContain('Flat means a change of less than 4.0% over the period.');
    }),
  ));

test('web small multiples shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the bookings. Try again.');
      expect(play.root.text()).toContain('No bookings yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('application')).length).toBe(2);
    }),
  ));
