import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockResearchRun } from '@/src/gallery-block-research-run';

const Demo = Html.component({
  name: 'BlockResearchRunTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockResearchRun(h)['block-research-run'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web research run streams steps and answer, can stop and switch to a follow-up', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain(
        'Why do Harbour Street and Mill Lane lose so many bookings to late cancellations?',
      );
      expect(play.root.text()).toContain('Researching for 00:00');

      for (let i = 0; i < 210; i++) {
        yield* TestClock.adjust('30 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Researched in');
      expect(play.root.text()).toContain('6 sources read');
      expect(play.root.text()).toContain('What would earlier reminder texts change?');

      yield* play.click(
        HtmlLocator.role('button', { name: 'What would earlier reminder texts change?' }),
      );
      expect(play.root.text()).toContain('Researching for 00:00');

      yield* play.click(HtmlLocator.role('button', { name: 'Stop the research' }));
      expect(play.root.text()).toContain('Stopped after');
      expect(play.root.get(HtmlLocator.role('button', { name: 'Start again' }))).toBeDefined();
    }),
  ));
