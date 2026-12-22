import { expect, test } from 'bun:test';

import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as WorkoutSync from '@features/workout/model/workout-sync';
import { WorkoutScreen } from '@features/workout/web/workout-screen';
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
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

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

function queuedPool() {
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
  return { pool, originalJson };
}

const button = (name: string) => HtmlLocator.role('button', { name });

test('Today names every preview and shows the selected target without starting playback', async () => {
  const { pool } = queuedPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: '2026-04-15' });
        yield* play.expect(button('New session')).toHaveAttribute('title', 'New session');
        const next = HtmlLocator.role('radio', { name: '2. Goblet Squat' });
        yield* play.expect(next).toHaveAttribute('title', 'Goblet Squat');
        yield* play.click(next);
        expect(play.root.get(next).attrs?.['aria-checked']).toBe('true');
        yield* play.expect(Locator.text('Goblet Squat', { exact: true })).toExist();
        yield* play.expect(Locator.text('10 reps · Set 1/1', { exact: true })).toExist();
        yield* play.expect(button('Start workout')).toExist();
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});

test('Today keeps a joined session reachable across midnight until it is logged', async () => {
  const { pool } = queuedPool();
  const queuedWorkoutId = 'queued-today';
  const live = Playback.createLiveWorkoutState(queuedWorkoutId, sampleSteps);
  pool.run(Contract.syncLivePlayback, {
    id: 'shared-session',
    spaceId: 'room',
    activeUserId: 'local-athlete',
    queuedWorkoutId,
    status: 'playing',
    stepIndex: 1,
    stateJson: JSON.stringify(
      Playback.reduceLiveWorkoutState(live, { type: 'jumpTo', stepIndex: 1 }),
    ),
    controllerDevice: 'phone',
  });
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: '2026-04-16' });
      yield* play.click(button('Join live session'));
      yield* play.click(button('Today'));
      expect(play.root.all(button('Generate workout'))).toHaveLength(0);
      yield* play.click(button('Resume workout'));
      yield* play.click(button('Done · Next'));
      yield* play.click(button('Today'));
      yield* play.click(button('Review & finish'));
      yield* play.click(button('Finish & log workout'));
      yield* play.expect(button('Generate workout')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});

test('Today protects the active workout on return and announces completion', async () => {
  const { pool } = queuedPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: '2026-04-15' });
        yield* play.click(button('Start workout'));
        yield* play.click(button('Today'));
        yield* play.expect(button('New session')).toBeDisabled();
        yield* play.click(button('Resume workout'));
        yield* play.click(button('Finish early'));
        yield* play
          .expect(
            Locator.inside(
              HtmlLocator.role('status'),
              Locator.text('Workout logged. Streak updated.'),
            ),
          )
          .toExist();
        expect(play.root.get(button('New session')).attrs?.['disabled']).toBeUndefined();
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});

test('Today has one adjustment submit button and exposes the selected training balance', async () => {
  const { pool } = queuedPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: '2026-04-15' });
        yield* play.click(button('Toggle workout adjustments'));
        yield* play.expect(button('Apply adjustment')).toHaveAttribute('type', 'submit');
        yield* play.expect(button('Apply adjustment')).toBeDisabled();
        yield* play.click(button('Gear & streak'));
        expect(play.root.get(button('Hybrid')).attrs?.['aria-pressed']).toBe('true');
        expect(play.root.get(button('Cardio-first')).attrs?.['aria-pressed']).toBe('false');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});

test('AdjustWorkoutCommand refuses low-energy shorten with 0 earned tokens without mutating queue', async () => {
  const { pool, originalJson } = queuedPool();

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

test('Today leaves past sessions in history and loads the saved studio appearance', async () => {
  const { pool } = queuedPool();
  const past = pool.get(Contract.queuedWorkoutRecord, 'queued-today');
  if (!past) {
    throw new Error('Missing queued workout');
  }
  expect(Helpers.selectTodayWorkout([{ ...past, status: 'completed' }], '2026-04-16')).toBeNull();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(HeadlessWorkout, {
          initialDate: '2026-04-15',
          initialStudioDark: true,
        });
        yield* TestHost.settle;
        expect(mounted.model()?.studioDark).toBe(true);
        mounted.send(WorkoutModel.Message.ToggledStudioTheme());
        mounted.send(WorkoutModel.Message.ChangedHistoryPage({ page: 2 }));
        yield* TestHost.settle;
        expect(mounted.model()?.studioDark).toBe(false);
        expect(mounted.model()?.historyPage).toBe(2);
        mounted.send(WorkoutModel.Message.ChangedHistoryPage({ page: -1 }));
        yield* TestHost.settle;
        expect(mounted.model()?.historyPage).toBe(1);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});
