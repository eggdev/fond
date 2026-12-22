import { expect, test } from 'bun:test';

import { workoutHistory } from '@features/workout/web/workout-history';
import type { WorkoutSession } from '@repo/workout/contract/workout';
import { Effect, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

const sessions = globalThis.Array.from({ length: 9 }, (_, index): WorkoutSession => ({
  id: String(index),
  userId: 'athlete',
  date: `2026-04-0${9 - index}`,
  archetype: 'lower_strength',
  title: `Leg day ${9 - index}`,
  durationMinutes: 30,
  shortened: index === 8,
  planJson: '{}',
  completedAt: `2026-04-0${9 - index}T12:00:00Z`,
  exportedToHealth: false,
  updatedAt: `2026-04-0${9 - index}T12:00:00Z`,
}));

const Message = UiSchema.TaggedEnum({ PageChanged: { page: Schema.Int } });
const history = (records: ReadonlyArray<WorkoutSession>) =>
  Html.component({ name: 'WorkoutHistoryTest', model: Schema.Int, message: Message }).make({
    init: () => 99,
    update: { PageChanged: (_, { page }) => page },
    view: (h, page) =>
      workoutHistory(h, records, page, (next) => Message.PageChanged({ page: next })),
  });

test('history keeps the most recent workouts first and clamps stale pages as records change', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(history(sessions), {});
      expect(play.root.text()).toContain('Leg day 1');
      expect(play.root.text()).toContain('Shortened');
      expect(play.root.text()).not.toContain('Leg day 2');
      yield* play.click(HtmlLocator.role('button', { name: 'Go to previous page' }));
      const text = play.root.text();
      expect(text).toContain('Leg day 9');
      expect(text).toContain('Leg day 2');
      expect(text.indexOf('Leg day 9')).toBeLessThan(text.indexOf('Leg day 2'));
      expect(text).not.toContain('Leg day 1');
      yield* play.click(HtmlLocator.role('button', { name: 'Go to next page' }));
      expect(play.root.text()).toContain('Leg day 1');
    }).pipe(Effect.scoped, Effect.provide(TestHost.layer())),
  );
});

test('empty history explains how to log a workout and omits pagination', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(history([]), {});
      expect(play.root.text()).toContain('Finish a workout from Today');
      expect(HtmlLocator.role('navigation').all(play.root.container)).toHaveLength(0);
    }).pipe(Effect.scoped, Effect.provide(TestHost.layer())),
  );
});
