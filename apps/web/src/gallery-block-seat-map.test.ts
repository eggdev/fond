import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSeatMap } from '@/src/gallery-block-seat-map';

const Demo = Html.component({
  name: 'BlockSeatMapTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSeatMap(h)['block-seat-map'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web seat map picks a seat, updates totals and books it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Steady hands: a suturing workshop');
      expect(play.root.text()).toContain('Your seats 0 of 6');

      yield* play.click(HtmlLocator.role('checkbox', { name: /^Row B, seat 1,/u }));
      expect(play.root.text()).toContain('Your seats 1 of 6');
      expect(play.root.text()).toContain('Held for 10:00');
      expect(play.root.text()).toContain('Chose row b, seat 1.');

      yield* play.click(HtmlLocator.role('button', { name: 'Book 1 seat' }));
      expect(play.root.text()).toContain('Booked 1 seat.');
      expect(play.root.text()).toContain('Your seats 0 of 6');
    }),
  ));

test('web seat map filters by tier and zooms', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const front = HtmlLocator.role('button', { name: /Front/u });
      yield* play.click(front);
      expect(play.root.get(front).attrs?.['aria-pressed']).toBe('true');

      yield* play.click(HtmlLocator.role('button', { name: 'Show the whole hall' }));
      yield* play.click(front);
      expect(play.root.get(front).attrs?.['aria-pressed']).toBe('false');
    }),
  ));
