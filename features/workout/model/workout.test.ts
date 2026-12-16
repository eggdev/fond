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
    cues: ['Drive knees out over toes'],
    audio: { introCue: 'Goblet squats, 10 reps.' },
  },
];

function createTestPool() {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  return pool;
}

test('plan envelope round-trips plan and compiled playback steps', () => {
  const encoded = Helpers.encodePlanEnvelope(samplePlan, sampleSteps);
  const decoded = Helpers.decodePlanEnvelope(encoded);
  expect(decoded).not.toBeNull();
  expect(decoded?.plan.title).toBe('Lower Body Strength');
  expect(decoded?.steps).toHaveLength(2);
  const secondStep = sampleSteps[1];
  expect(secondStep).toBeDefined();
  if (secondStep) {
    expect(Helpers.formatStepTarget(secondStep)).toBe('10 reps · Set 1/1');
  }
});

test('low-energy shorten detection catches energy phrases and ignores soreness swaps', () => {
  expect(Helpers.requestsLowEnergyShorten('Low energy 15 min')).toBe(true);
  expect(Helpers.requestsLowEnergyShorten('tired today, shorten it')).toBe(true);
  expect(Helpers.requestsLowEnergyShorten('My calf is sore')).toBe(false);
  expect(Helpers.requestsLowEnergyShorten('Only dumbbells')).toBe(false);
});

test('AdjustWorkoutCommand refuses low-energy shorten with 0 earned tokens without mutating queue', async () => {
  const pool = createTestPool();
  const originalJson = Helpers.encodePlanEnvelope(samplePlan, sampleSteps);
  pool.run(Contract.saveQueuedWorkout, {
    id: 'queued-today',
    userId: 'local-athlete',
    date: '2026-04-15',
    archetype: 'lower_strength',
    title: 'Lower Body Strength',
    durationMinutes: 30,
    status: 'queued',
    shortened: false,
    planJson: originalJson,
    constraintsJson: '[]',
  });

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(HeadlessWorkout, { initialDate: '2026-04-15' });
        yield* TestHost.settle;
        mounted.send(
          WorkoutModel.Message.ClickedAdjust({
            queuedWorkoutId: 'queued-today',
            prompt: 'Low energy 15 min',
          }),
        );
        yield* TestHost.settle;
        expect(mounted.model()?.errorMessage).toContain('3 consecutive scheduled workouts');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );

  const saved = pool.get(Contract.queuedWorkoutRecord, 'queued-today');
  expect(saved?.shortened).toBe(false);
  expect(saved?.planJson).toBe(originalJson);
});

test('SaveEquipmentCommand and RecordHealthActiveDayCommand update shared gear and streak ledger', async () => {
  const pool = createTestPool();

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(HeadlessWorkout, { initialDate: '2026-04-15' });
        yield* TestHost.settle;
        mounted.send(
          WorkoutModel.Message.UpdatedEquipment({
            item: 'kettlebell',
            count: 2,
            weightsJson: '[25,35]',
            note: 'Two competition bells',
          }),
        );
        mounted.send(WorkoutModel.Message.ClickedHealthActiveDay());
        yield* TestHost.settle;
        expect(mounted.model()?.statusNotice).toContain('Apple Health active day logged');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );

  const equipIds = pool.ids(Contract.householdEquipmentRecord);
  expect(equipIds).toHaveLength(1);
  const equipId = equipIds[0];
  expect(equipId).toBeDefined();
  const kb = equipId ? pool.get(Contract.householdEquipmentRecord, equipId) : undefined;
  expect(kb?.count).toBe(2);

  const streakIds = pool.ids(Contract.streakLedgerRecord);
  expect(streakIds).toHaveLength(1);
  const streakId = streakIds[0];
  expect(streakId).toBeDefined();
  const streak = streakId ? pool.get(Contract.streakLedgerRecord, streakId) : undefined;
  expect(streak?.consecutiveScheduledCount).toBe(1);
  expect(streak?.totalCompleted).toBe(1);
});
