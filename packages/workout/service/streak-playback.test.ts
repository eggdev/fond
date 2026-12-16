import { expect, test } from 'bun:test';

import * as Streak from '@repo/workout/service/streak';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import { Effect } from 'effect';

test('three consecutive scheduled completions grant one shorten token capped at three', async () => {
  let ledger = Streak.createStreakLedger('member-1');
  const dates = [
    '2026-10-01',
    '2026-10-03',
    '2026-10-05',
    '2026-10-07',
    '2026-10-09',
    '2026-10-11',
    '2026-10-13',
    '2026-10-15',
    '2026-10-17',
    '2026-10-19',
    '2026-10-21',
    '2026-10-23',
  ];

  for (const date of dates) {
    ledger = await Effect.runPromise(
      Streak.recordCompletedWorkout(ledger, date, { isScheduledDay: true }),
    );
  }
  expect(ledger.consecutiveScheduledCount).toBe(12);
  expect(ledger.earnedShortenTokens).toBe(3);

  const redeemed = await Effect.runPromise(Streak.redeemShortenToken(ledger));
  expect(redeemed.earnedShortenTokens).toBe(2);

  const emptyExit = await Effect.runPromiseExit(
    Streak.redeemShortenToken(Streak.createStreakLedger('member-2')),
  );
  expect(emptyExit._tag).toBe('Failure');
});

test('live playback reducer emits intro, midpoint, countdown, and completion cues', () => {
  const step: PlaybackStep = {
    index: 0,
    id: 'step-1',
    blockId: 'b1',
    blockKind: 'warm_up',
    blockTitle: 'Warm Up',
    stepKind: 'exercise',
    pacing: 'timed',
    title: 'Arm Circles',
    exerciseId: 'arm-circle',
    motionId: 'arm-circle',
    animationStatus: 'done',
    side: 'both',
    plannedSeconds: 30,
    cues: ['Keep shoulders down.'],
    audio: {
      introCue: 'Arm Circles, 30 seconds.',
      midpointCue: 'Halfway through Arm Circles.',
      countdownCue: '3, 2, 1.',
    },
  };

  let state = PlaybackReducer.createLiveWorkoutState('sess-1', [step]);
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'start' });
  expect(state.status).toBe('running');
  expect(state.pendingAudioQueue.map((c) => c.kind)).toEqual(['intro']);

  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'consumeAudioQueue' });
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 16_000 });
  expect(state.pendingAudioQueue.map((c) => c.kind)).toEqual(['midpoint']);

  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 12_000 });
  expect(state.pendingAudioQueue.map((c) => c.kind)).toEqual(['midpoint', 'countdown']);

  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 3000 });
  expect(state.status).toBe('completed');
});
