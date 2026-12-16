import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockRevenueGlobe } from '@/src/gallery-block-revenue-globe';

const Demo = Html.component({
  name: 'BlockRevenueGlobeTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRevenueGlobe(h)['block-revenue-globe'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web revenue globe selects a city, replays the day and toggles spin', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      // The hour axis ends the day at 24:00, not back at 00:00.
      expect(play.root.text()).toContain('24:00');
      expect(play.root.text()).toContain('Payments arriving in Larkfield');
      expect(play.root.text()).toContain('London has sent the most so far');

      yield* play.click(HtmlLocator.role('button', { name: /London.*3,585$/u }));
      expect(play.root.text()).toContain('London selected.');

      yield* play.click(HtmlLocator.role('button', { name: 'Pause rotation' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Resume rotation' })).attrs?.[
          'aria-pressed'
        ],
      ).toBe('true');

      yield* play.click(HtmlLocator.role('button', { name: 'Replay today' }));
      expect(play.root.text()).toContain('Replay');
      expect(play.root.text()).toContain('$0 from 0 payments by 00:00');

      for (let i = 0; i < 35; i++) {
        yield* TestClock.adjust('50 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('16:41');
      expect(play.root.text()).toContain('Live');
    }),
  ));

test('web revenue globe shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the payments. Try again.');
      expect(play.root.text()).toContain('No payments yet today');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the payments');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('button', { name: 'Replay today' })).length).toBe(2);
    }),
  ));
