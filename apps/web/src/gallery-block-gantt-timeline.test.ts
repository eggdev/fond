import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockGanttTimeline } from '@/src/gallery-block-gantt-timeline';

const Demo = Html.component({
  name: 'BlockGanttTimelineTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockGanttTimeline(h)['block-gantt-timeline'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web gantt timeline folds groups, switches zoom, nudges tasks, and undoes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Evening hours launch');
      expect(play.root.text()).toContain('Patient demand survey');

      yield* play.click(HtmlLocator.role('button', { name: /Research, 2 tasks, shown/u }));
      expect(play.root.text()).not.toContain('Patient demand survey');

      yield* play.click(HtmlLocator.role('button', { name: /Research, 2 tasks, hidden/u }));
      expect(play.root.text()).toContain('Patient demand survey');

      yield* play.click(HtmlLocator.role('radio', { name: 'Month' }));
      expect(play.root.text()).toContain('October');

      const surveyBar = HtmlLocator.role('button', { name: /Patient demand survey/u });
      yield* play.fire(surveyBar, 'keydown', { key: 'ArrowRight', alt: true, shift: false });
      expect(play.root.text()).toContain('Patient demand survey now runs Oct 20 to Oct 28.');

      yield* play.click(HtmlLocator.role('button', { name: 'Undo' }));
      expect(play.root.text()).toContain('Undid the last change.');
    }),
  ));
