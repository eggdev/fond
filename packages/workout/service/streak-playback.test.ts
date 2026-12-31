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

test('projectLiveWorkoutState catches up running timers across steps without replaying old cues', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const plan = Effect.runSync(
    Planner.generateCohesiveSession(catalog.library, catalog.defaultEquipment, {
      archetype: 'flow_mobility',
      seed: 11,
      targetMinutes: 15,
    }),
  );
  const steps = Playback.compilePlaybackSteps(plan, catalog.library);
  const firstStepMs = (steps[0]?.plannedSeconds ?? 30) * 1000;
  const started = PlaybackReducer.reduceLiveWorkoutState(
    PlaybackReducer.createLiveWorkoutState('sync-proj-1', steps),
    { type: 'start' },
  );
  const anchored = { ...started, syncedAtMs: 1_700_000_000_000, originClientId: 'peloton-a' };

  const projected = PlaybackReducer.projectLiveWorkoutState(
    anchored,
    undefined,
    1_700_000_000_000 + firstStepMs + 8000,
  );
  expect(projected.currentStepIndex).toBe(1);
  expect(projected.stepElapsedMs).toBe(8000);
  expect(projected.pendingAudioQueue).toHaveLength(0);

  // Paused sessions do not advance when projected.
  const paused = PlaybackReducer.reduceLiveWorkoutState(anchored, { type: 'pause' });
  const projectedPaused = PlaybackReducer.projectLiveWorkoutState(
    paused,
    undefined,
    1_700_000_060_000,
  );
  expect(projectedPaused.status).toBe('paused');
  expect(projectedPaused.stepElapsedMs).toBe(0);
});

test('mergeRemoteLiveWorkoutState ignores own echoes, avoids jitter on bike stats, and adopts drift or step changes', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const plan = Effect.runSync(
    Planner.generateCohesiveSession(catalog.library, catalog.defaultEquipment, {
      archetype: 'flow_mobility',
      seed: 12,
      targetMinutes: 15,
    }),
  );
  const steps = Playback.compilePlaybackSteps(plan, catalog.library);
  const started = PlaybackReducer.reduceLiveWorkoutState(
    PlaybackReducer.createLiveWorkoutState('sync-merge-1', steps),
    { type: 'start' },
  );
  const local = PlaybackReducer.reduceLiveWorkoutState(started, { type: 'tick', deltaMs: 10_000 });

  // Own echo is ignored.
  const echo = PlaybackReducer.mergeRemoteLiveWorkoutState(
    local,
    { ...local, originClientId: 'phone-1', syncedAtMs: 1_700_000_010_000 },
    { nowMs: 1_700_000_011_000, localClientId: 'phone-1' },
  );
  expect(echo.changed).toBe(false);

  // Small drift (1s) with fresh bike telemetry merges bikeStats without resetting local timer.
  const telemetryUpdate = PlaybackReducer.mergeRemoteLiveWorkoutState(
    local,
    {
      ...local,
      stepElapsedMs: 9000,
      syncedAtMs: 1_700_000_010_000,
      originClientId: 'peloton-1',
      bikeStats: {
        sensorStatus: 'connected',
        source: 'titan-usb',
        cadenceRpm: 86,
        resistance: 42,
        outputWatts: 185,
        speedMph: 20.1,
        totalOutputKj: 22.4,
        distanceMiles: 1.8,
        avgOutputWatts: 180,
        peakOutputWatts: 210,
        avgCadenceRpm: 84,
        avgResistance: 41,
        activeSeconds: 20,
        sampleCount: 40,
        outputSumWatts: 7200,
        cadenceSumRpm: 3360,
        resistanceSum: 1640,
        permissionNeeded: false,
        error: null,
      },
    },
    { nowMs: 1_700_000_010_000, localClientId: 'phone-1' },
  );
  expect(telemetryUpdate.changed).toBe(true);
  expect(telemetryUpdate.stepTransitioned).toBe(false);
  expect(telemetryUpdate.state.stepElapsedMs).toBe(10_000);
  expect(telemetryUpdate.state.bikeStats?.cadenceRpm).toBe(86);

  // Large drift (> 2.5s) snaps timer to remote clock.
  const drifted = PlaybackReducer.mergeRemoteLiveWorkoutState(
    local,
    {
      ...local,
      stepElapsedMs: 20_000,
      syncedAtMs: 1_700_000_020_000,
      originClientId: 'peloton-1',
    },
    { nowMs: 1_700_000_020_000, localClientId: 'phone-1' },
  );
  expect(drifted.changed).toBe(true);
  expect(drifted.state.stepElapsedMs).toBe(20_000);
});
