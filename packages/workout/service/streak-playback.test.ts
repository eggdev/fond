import { expect, test } from 'bun:test';

import * as FitnessFiles from '@repo/workout/runtime/fitness-files.server';
import * as Planner from '@repo/workout/service/planner';
import * as Playback from '@repo/workout/service/playback';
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

test('1-second ticks emit distinct 3, 2, and 1 countdown cues and pre_transition cue', () => {
  const step: PlaybackStep = {
    index: 0,
    id: 'ride-seg-1',
    blockId: 'ride-1',
    blockKind: 'ride',
    blockTitle: 'Zone 2 Ride',
    stepKind: 'ride_segment',
    pacing: 'timed',
    title: 'Flat (seated)',
    exerciseId: 'bike-erg',
    motionId: 'bike-erg',
    animationStatus: 'done',
    side: 'both',
    plannedSeconds: 60,
    cues: ['Smooth circles.'],
    audio: {
      introCue: 'Flat road.',
      preTransitionCue: '15 seconds left. Next up: standing climb.',
      countdownCue: '3, 2, 1.',
    },
  };

  let state = PlaybackReducer.createLiveWorkoutState('sess-cd', [step]);
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'start' });
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'consumeAudioQueue' });

  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 46_000 });
  expect(state.pendingAudioQueue.map((c) => c.kind)).toEqual(['pre_transition']);
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'consumeAudioQueue' });

  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 11_000 });
  expect(state.pendingAudioQueue.map((c) => [c.kind, c.text])).toEqual([['countdown', '3']]);
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 1000 });
  expect(state.pendingAudioQueue.map((c) => [c.kind, c.text])).toEqual([
    ['countdown', '3'],
    ['countdown', '2'],
  ]);
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 1000 });
  expect(state.pendingAudioQueue.map((c) => [c.kind, c.text])).toEqual([
    ['countdown', '3'],
    ['countdown', '2'],
    ['countdown', '1'],
  ]);
  state = PlaybackReducer.reduceLiveWorkoutState(state, { type: 'tick', deltaMs: 1000 });
  expect(state.status).toBe('completed');
});

test('Zone 2 ride generates varied spin-class tracks with standing relief, 30s unclip, pre-transition cues, and cool-down prep buffers', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const plan = await Effect.runPromise(
    Planner.generateCohesiveSession(catalog.library, catalog.defaultEquipment, {
      archetype: 'peloton_ride',
      rideStyle: 'zone2_base',
      targetMinutes: 30,
      seed: 1,
    }),
  );
  const rideBlock = plan.blocks.find((b) => b.kind === 'ride');
  expect(rideBlock).toBeDefined();
  if (rideBlock?.kind === 'ride') {
    expect(rideBlock.restAfterS).toBe(30);
    expect(rideBlock.segments.some((s) => s.position === 'standing')).toBe(true);
    expect(rideBlock.segments.length).toBeGreaterThanOrEqual(5);
  }
  const steps = Playback.compilePlaybackSteps(plan, catalog.library);
  const rideSteps = steps.filter((s) => s.rideTarget !== undefined);
  expect(rideSteps.some((s) => s.audio.preTransitionCue !== undefined)).toBe(true);
  const unclipStep = steps.find((s) => s.title === 'Unclip & come to the mat');
  expect(unclipStep?.plannedSeconds).toBe(30);
  expect(unclipStep?.audio.restCue).toContain('Unclip from the pedals');
  const coolDownSteps = steps.filter(
    (s) => s.blockKind === 'cool_down' && s.stepKind === 'exercise',
  );
  expect(coolDownSteps.length).toBeGreaterThan(0);
  for (const step of coolDownSteps) {
    expect(step.prepSeconds).toBeGreaterThanOrEqual(4);
    expect(step.workSeconds).toBeGreaterThan(0);
    expect(step.plannedSeconds).toBe((step.workSeconds ?? 0) + (step.prepSeconds ?? 0));
    expect(step.audio.countdownCue).toBe('3, 2, 1.');
  }
});
