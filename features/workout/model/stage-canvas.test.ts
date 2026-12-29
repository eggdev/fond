import { expect, test } from 'bun:test';

import * as StageCanvas from '@features/workout/model/stage-canvas';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import { Effect, Queue, Stream } from 'effect';

const phase: MovementPhaseSnapshot = {
  phaseLabel: 'Concentric drive',
  breathCue: 'Exhale',
  repProgress: 0.4,
  power: 0.5,
  groundForce: 0.7,
  muscles: {
    legs: [0.8, 0.8, 0, 0],
    trunk: [0.5, 0.5, 0, 0],
    upper: [0, 0, 0, 0],
    feelLabel: 'Feel: Quads & glutes',
  },
};
const playing = { paused: false, reduced: false };
const rep = { playback: 'loop' } as const;

test('rides keep breathing steady across pedal strokes and holds omit rep progress', () => {
  const ride = { ...rep, ride: true };
  const first = StageCanvas.formReadout(ride, phase, playing);
  const second = StageCanvas.formReadout(ride, { ...phase, breathCue: 'Inhale' }, playing);
  expect(first).toEqual({
    text: 'Feel: Quads & glutes · Pedal cycle · Breathe steadily',
    progress: 0.4,
  });
  expect(second.text).toBe(first.text);
  expect(StageCanvas.formReadout({ playback: 'hold' }, phase, playing)).toEqual({
    text: 'Feel: Quads & glutes · Settle into pose · Breathe steadily',
    progress: 0.4,
  });
});

test('switching, pausing and reduced motion replace timed cues until motion resumes', () => {
  expect(StageCanvas.formReadout(rep, null, playing)).toEqual({
    text: 'Changing movement…',
    progress: 0,
  });
  expect(StageCanvas.formReadout(rep, phase, { paused: true, reduced: false })).toEqual({
    text: 'Feel: Quads & glutes · Paused',
    progress: 0.4,
  });
  expect(StageCanvas.formReadout(rep, phase, { paused: false, reduced: true })).toEqual({
    text: 'Feel: Quads & glutes · Still form',
    progress: 0,
  });
  expect(StageCanvas.formReadout(rep, phase, playing)).toEqual({
    text: 'Feel: Quads & glutes · Concentric drive · Exhale',
    progress: 0.4,
  });
});

test('switching movement interrupts the old load and retry uses only the current movement', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const retry = new EventTarget();
      const selections = yield* Queue.unbounded<string>();
      const events = yield* Queue.unbounded<string>();
      const load = (name: string) =>
        Effect.gen(function* () {
          yield* Queue.offer(events, name);
          if (name === 'lunge') {
            yield* Effect.never.pipe(Effect.onInterrupt(() => Queue.offer(events, 'cancelled')));
          }
        });
      yield* Effect.forkChild(
        StageCanvas.followSelection(retry, Stream.fromQueue(selections), load),
      );
      yield* Queue.offer(selections, 'lunge');
      const first = yield* Queue.take(events);
      yield* Queue.offer(selections, 'swing');
      const cancelled = yield* Queue.take(events);
      const second = yield* Queue.take(events);
      // A retry is a separate user event after the failed load has returned.
      yield* Effect.yieldNow;
      retry.dispatchEvent(new Event('click'));
      const retried = yield* Queue.take(events);
      expect([first, cancelled, second, retried]).toEqual(['lunge', 'cancelled', 'swing', 'swing']);
    }),
  );
});
