import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockTaskBreakdown } from '@/src/gallery-block-task-breakdown';

const Demo = Html.component({
  name: 'BlockTaskBreakdownTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTaskBreakdown(h)['block-task-breakdown'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });

test('web task breakdown streams a plan, edits and redrafts a task, and sends to tracker', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Plan a goal');
      expect(play.root.text()).toContain('Write a goal and press Enter to draft the tasks.');

      yield* play.click(button('Break it down'));
      expect(play.root.text()).toContain('Stop');
      expect(play.root.text()).toContain('Drafting the plan');

      yield* TestClock.adjust('6000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Break it down');
      expect(play.root.text()).toContain('Pilot at Harbour Street and measure filled slots');

      yield* play.click(button('Draft task 1 again'));
      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Sit with two front desks for a morning of cancellations');

      yield* play.click(button('Send to tracker'));
      yield* TestClock.adjust('3000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Created FH-301');
      expect(play.root.text()).toContain('6 of 6 issues created');
    }),
  ));
