import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockLineReplay } from '@/src/gallery-block-line-replay';

const Demo = Html.component({
  name: 'BlockLineReplayTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLineReplay(h)['block-line-replay'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web line replay jumps to key moments, switches speed, and toggles play', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Booking page, Thursday replay');
      expect(play.root.text()).toContain('00:00');

      yield* play.click(button(/Reminder texts sent/u));
      expect(play.root.text()).toContain('07:10');
      expect(play.root.text()).toContain("Patients opened tomorrow's reminders");
      expect(play.root.text()).toContain('372');

      yield* play.click(button('2x'));
      yield* play.click(button('Play'));
      expect(play.root.text()).toContain('Playing');
      yield* play.click(button('Pause'));
    }),
  ));

test('web line replay shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the visits. Try again.');
      expect(play.root.text()).toContain('No visits yet today');

      yield* play.click(button('Retry'));
      expect(play.root.text()).not.toContain('Could not load the visits');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(button('Play')).length).toBe(2);
    }),
  ));
