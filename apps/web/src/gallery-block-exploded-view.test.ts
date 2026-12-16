import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockExplodedView } from '@/src/gallery-block-exploded-view';

const Demo = Html.component({
  name: 'BlockExplodedViewTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockExplodedView(h)['block-exploded-view'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web exploded view renders layers and jumps between steps', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Inside the takings screen');
      expect(play.root.text()).toContain('The takings screen a clinic owner opens each morning.');
      expect(play.root.text()).toContain('$4,820');

      yield* play.click(HtmlLocator.role('button', { name: 'Spread' }));
      expect(play.root.text()).toContain('Five layers pull apart, each with its own job.');

      yield* play.click(HtmlLocator.role('button', { name: 'Chart' }));
      expect(play.root.text()).toContain(
        'The chart gives each day a bar, so a slow day stands out.',
      );

      yield* play.click(HtmlLocator.role('button', { name: 'Together' }));
      expect(play.root.text()).toContain('The layers close and the screen stands up again.');
    }),
  ));

test('web exploded view shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the takings. Try again.');
      expect(play.root.text()).toContain('Nothing on this screen yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the takings');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('button', { name: 'Together' })).length).toBe(2);
    }),
  ));
