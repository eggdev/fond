import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockGoalTracker } from '@/src/gallery-block-goal-tracker';

const Demo = Html.component({
  name: 'BlockGoalTrackerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockGoalTracker(h)['block-goal-tracker'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web goal tracker steps quarters and checks in on a key result', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic growth goals');
      expect(play.root.text()).toContain('Q4 2026');
      expect(play.root.text()).toContain('Bring no-shows under five percent');

      yield* play.click(button('Previous quarter'));
      expect(play.root.text()).toContain('Q3 2026');
      expect(play.root.text()).toContain('Final scores. This quarter is closed.');

      yield* play.click(button('Next quarter'));
      expect(play.root.text()).toContain('Q4 2026');

      yield* play.click(HtmlLocator.role('button', { name: /Bring no-shows under five percent/u }));
      yield* play.click(button('Check in on Visits missed without notice'));
      yield* play.fire(HtmlLocator.label('New value, target 4.9%'), 'input', { value: '5.5' });
      yield* play.fire(HtmlLocator.label('Note for the team'), 'input', {
        value: 'Reminders helped',
      });
      yield* play.click(button('Save check-in'));

      expect(play.root.text()).toContain('5.5% of 4.9%');
      expect(play.root.text()).toContain('Last check-in: Reminders helped');
    }),
  ));
