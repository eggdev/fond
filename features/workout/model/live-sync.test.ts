import { expect, test } from 'bun:test';

import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as WorkoutSync from '@features/workout/model/workout-sync';
import { accessClient } from '@repo/access/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import { workoutClient } from '@repo/workout/runtime/client';
import type { PlaybackStep, SessionPlan } from '@repo/workout/types/workout';
import * as Playback from '@repo/workout/ui/playback-reducer';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const HeadlessWorkout = Component.define(WorkoutModel.workoutDefinition)
  .make({
    ...WorkoutModel.workoutLogic,
    view: (h) => h.el('div'),
  })
  .pipe(Component.provide(WorkoutSync.WorkoutSyncLayer));

const samplePlan: SessionPlan = {
  id: 'plan-1',
  title: 'Lower Body Strength',
  archetype: 'lower_strength',
  targetMinutes: 30,
  estimatedSeconds: 1800,
  focusAreas: ['quads', 'glutes'],
  blocks: [
    {
      id: 'warm-1',
      kind: 'warm_up',
      title: 'Mobility Warmup',
      items: [{ exerciseId: '90-90-get-ups', mode: 'work_time', workS: 45, sides: 'alternating' }],
    },
    {
      id: 'str-1',
      kind: 'strength_sets',
      title: 'Goblet Squats',
      sets: 1,
      restS: 30,
      items: [{ exerciseId: 'goblet-squat', mode: 'reps', reps: 10, sides: 'both' }],
    },
  ],
};

const sampleSteps: ReadonlyArray<PlaybackStep> = [
  {
    index: 0,
    id: 'step-warmup',
    blockId: 'warm-1',
    blockKind: 'warm_up',
    blockTitle: 'Mobility Warmup',
    stepKind: 'exercise',
    pacing: 'timed',
    title: '90/90 Get Ups',
    exerciseId: '90-90-get-ups',
    motionId: '90-90-get-ups',
    animationStatus: 'done',
    side: 'alternating',
    plannedSeconds: 45,
    cues: ['Keep chest tall as hips rotate'],
    audio: { introCue: 'Begin 90/90 get ups for 45 seconds.' },
  },
  {
    index: 1,
    id: 'step-squat',
    blockId: 'str-1',
    blockKind: 'strength_sets',
    blockTitle: 'Goblet Squats',
    stepKind: 'exercise',
    pacing: 'self_paced',
    title: 'Goblet Squat',
    exerciseId: 'goblet-squat',
    motionId: 'goblet-squat',
    animationStatus: 'done',
    side: 'both',
    set: 1,
    totalSets: 1,
    targetReps: 10,
    plannedSeconds: 35,
    cues: ['Brace core and drive knees out'],
    audio: { introCue: 'Goblet squat, 10 reps.' },
  },
];

function queuedPool() {
  const { contracts, commands } = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(commands, contracts);
  pool.run(Contract.saveQueuedWorkout, {
    id: 'queued-today',
    userId: 'local-athlete',
    date: '2026-04-15',
    archetype: 'lower_strength',
    title: samplePlan.title,
    durationMinutes: 30,
    status: 'queued',
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(samplePlan, sampleSteps),
    constraintsJson: '[]',
  });
  return { pool };
}

test('joined workout session stays continuously in sync across remote pause, skip, clock drift, and completion', async () => {
  const { pool } = queuedPool();
  const queuedWorkoutId = 'queued-today';
  const baseLive = Playback.reduceLiveWorkoutState(
    Playback.createLiveWorkoutState(queuedWorkoutId, sampleSteps),
    { type: 'start' },
  );
  const nowMs = Date.now();
  const startState = {
    ...baseLive,
    syncedAtMs: nowMs - 10_000,
    originClientId: 'remote-peloton',
  };
  pool.run(Contract.syncLivePlayback, {
    id: 'live-general',
    spaceId: 'general',
    activeUserId: 'local-athlete',
    queuedWorkoutId,
    status: 'playing',
    stepIndex: 0,
    stateJson: JSON.stringify(startState),
    controllerDevice: 'peloton',
  });

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(HeadlessWorkout, { initialDate: '2026-04-15' });
        yield* TestHost.settle;

        mounted.send(
          WorkoutModel.Message.SyncedFromRemote({
            queuedWorkoutId,
            stateJson: JSON.stringify(startState),
            updatedAt: new Date(nowMs - 10_000).toISOString(),
          }),
        );
        yield* TestHost.settle;
        expect(mounted.model()?.viewMode).toBe('player');
        expect(mounted.model()?.liveState?.currentStepIndex).toBe(0);
        expect(mounted.model()?.liveState?.stepElapsedMs ?? 0).toBeGreaterThanOrEqual(9000);

        const pausedState = {
          ...Playback.reduceLiveWorkoutState(baseLive, { type: 'pause' }),
          stepElapsedMs: 18_000,
          syncedAtMs: nowMs + 8000,
          originClientId: 'remote-peloton',
        };
        mounted.send(
          WorkoutModel.Message.RemoteLiveUpdated({
            queuedWorkoutId,
            status: 'paused',
            stateJson: JSON.stringify(pausedState),
            updatedAt: new Date(nowMs + 8000).toISOString(),
            nowMs: nowMs + 10_000,
            localClientId: 'local-phone',
          }),
        );
        yield* TestHost.settle;
        expect(mounted.model()?.liveState?.status).toBe('paused');
        expect(mounted.model()?.liveState?.stepElapsedMs).toBe(18_000);

        const step2State = {
          ...Playback.reduceLiveWorkoutState(pausedState, { type: 'next' }),
          syncedAtMs: nowMs + 15_000,
          originClientId: 'remote-peloton',
        };
        mounted.send(
          WorkoutModel.Message.RemoteLiveUpdated({
            queuedWorkoutId,
            status: 'playing',
            stateJson: JSON.stringify(step2State),
            updatedAt: new Date(nowMs + 15_000).toISOString(),
            nowMs: nowMs + 16_000,
            localClientId: 'local-phone',
          }),
        );
        yield* TestHost.settle;
        expect(mounted.model()?.liveState?.currentStepIndex).toBe(1);

        mounted.send(
          WorkoutModel.Message.RemoteLiveUpdated({
            queuedWorkoutId,
            status: 'finished',
            stateJson: JSON.stringify({ ...step2State, status: 'completed' }),
            updatedAt: new Date(nowMs + 45_000).toISOString(),
            nowMs: nowMs + 45_000,
            localClientId: 'local-phone',
          }),
        );
        yield* TestHost.settle;
        expect(mounted.model()?.viewMode).toBe('today');
        expect(mounted.model()?.liveState).toBeNull();
        expect(mounted.model()?.statusNotice).toBe('Workout completed on another device.');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});

test('passive follower suppresses periodic heartbeat and never resurrects a finished live session', async () => {
  const { pool } = queuedPool();
  const queuedWorkoutId = 'queued-today';
  const baseLive = Playback.reduceLiveWorkoutState(
    Playback.createLiveWorkoutState(queuedWorkoutId, sampleSteps),
    { type: 'start' },
  );
  const nowMs = Date.now();
  const remoteLive = {
    ...baseLive,
    totalElapsedMs: 9000,
    stepElapsedMs: 9000,
    syncedAtMs: nowMs,
    originClientId: 'remote-peloton',
  };
  pool.run(Contract.syncLivePlayback, {
    id: 'live-general',
    spaceId: 'general',
    activeUserId: 'local-athlete',
    queuedWorkoutId,
    status: 'playing',
    stepIndex: 0,
    stateJson: JSON.stringify(remoteLive),
    controllerDevice: 'peloton',
  });

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(HeadlessWorkout, { initialDate: '2026-04-15' });
        yield* TestHost.settle;

        mounted.send(
          WorkoutModel.Message.SyncedFromRemote({
            queuedWorkoutId,
            stateJson: JSON.stringify(remoteLive),
            updatedAt: new Date(nowMs).toISOString(),
          }),
        );
        yield* TestHost.settle;

        pool.run(Contract.syncLivePlayback, {
          id: 'live-general',
          spaceId: 'general',
          activeUserId: 'local-athlete',
          queuedWorkoutId,
          status: 'finished',
          stepIndex: 0,
          stateJson: JSON.stringify({ ...remoteLive, status: 'completed' }),
          controllerDevice: 'peloton',
        });
        mounted.send(WorkoutModel.Message.Ticked({ deltaMs: 1000 }));
        yield* TestHost.settle;

        const record = pool.get(Contract.livePlaybackRecord, 'live-general');
        expect(record?.status).toBe('finished');
        expect(mounted.model()?.viewMode).toBe('today');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});
