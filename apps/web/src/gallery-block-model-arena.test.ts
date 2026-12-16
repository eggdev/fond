import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockModelArena } from '@/src/gallery-block-model-arena';

const Demo = Html.component({
  name: 'BlockModelArenaTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelArena(h)['block-model-arena'](),
});

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestClock.TestClock>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

/** The control of the live arena: the first on the page, above the loading, error and empty ones. */
const live = (name: string) =>
  Locator.make(`live ${name}`, (root) =>
    Locator.all(root, HtmlLocator.role('button', { name })).slice(0, 1),
  );

test('web model arena streams both answers, takes a vote and starts the next round', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Model arena');
      expect(play.root.text()).toContain('Prompt');
      expect(play.root.text()).toContain('Hidden model');
      expect(play.root.text()).toContain('Run a prompt to see this answer.');

      yield* play.click(live('Explain a fee'));
      yield* play.click(live('Run'));
      expect(play.root.text()).toContain('Thinking');
      yield* wait(600);
      expect(play.root.text()).toContain('Writing');
      yield* wait(6000);
      expect(play.root.text()).toContain('Done');
      expect(play.root.text()).toContain('$40 fee');

      yield* play.click(live('Pick A'));
      expect(play.root.text()).toContain('Saving your vote');
      expect(play.root.text()).not.toContain('You picked Juniper 3.');
      expect(play.root.get(live('Call a tie')).attrs).toHaveProperty('disabled');
      expect(play.root.get(live('Pick B')).attrs).toHaveProperty('disabled');
      yield* wait(400);
      expect(play.root.text()).toContain('You picked Juniper 3.');
      expect(play.root.text()).toContain('1,296');

      yield* play.click(live('Start next round'));
      expect(play.root.text()).toContain('Run a prompt to see this answer.');
    }),
  ));

test('web model arena stops a round with Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(live('Run'));
      yield* wait(800);
      yield* play.keydown(live('Stop'), 'Escape');
      yield* wait(400);
      expect(play.root.text()).toContain('Stopped');
      expect(play.root.get(live('Pick A')).attrs).toHaveProperty('disabled');
    }),
  ));

test('web model arena shows its loading, error and empty leaderboards, and retries', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading the leaderboard');
      expect(play.root.text()).toContain('The leaderboard did not load.');
      expect(play.root.text()).toContain('No votes yet');
      yield* play.click(HtmlLocator.role('button', { name: 'Try again' }));
      yield* wait(600);
      expect(play.root.text()).not.toContain('The leaderboard did not load.');
    }),
  ));
