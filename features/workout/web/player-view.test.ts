import { expect, test } from 'bun:test';

import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import { WorkoutScreen } from '@features/workout/web/workout-screen';
import { accessClient } from '@repo/access/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import { workoutClient } from '@repo/workout/runtime/client';
import type { PlaybackStep, SessionPlan } from '@repo/workout/types/workout';
import * as PlaybackReducer from '@repo/workout/ui/playback-reducer';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const today = '2026-04-15';
const yesterday = '2026-04-14';
const button = (name: string) => HtmlLocator.role('button', { name });
const steps: ReadonlyArray<PlaybackStep> = [
  {
    index: 0,
    id: 'warmup',
    blockId: 'mobility',
    blockKind: 'warm_up',
    blockTitle: 'Mobility',
    stepKind: 'exercise',
    pacing: 'timed',
    title: '90/90 Get Ups',
    exerciseId: '90-90-get-ups',
    motionId: '90-90-get-ups',
    animationStatus: 'done',
    side: 'alternating',
    plannedSeconds: 45,
    cues: [],
    audio: { introCue: 'Warm up.' },
  },
];

function joinedSession(dates: ReadonlyArray<string>) {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  const { spaceId, userId } = Queries.readPoolSnapshot(pool);
  for (const date of dates) {
    const plan: SessionPlan = {
      id: date,
      title: date === today ? 'Today’s workout' : 'Yesterday’s workout',
      archetype: 'flow_mobility',
      targetMinutes: 15,
      estimatedSeconds: 900,
      focusAreas: ['hips'],
      blocks: [],
    };
    pool.run(Contract.saveQueuedWorkout, {
      id: `queue-${date}`,
      userId,
      date,
      archetype: plan.archetype,
      title: plan.title,
      durationMinutes: plan.targetMinutes,
      status: 'queued',
      shortened: false,
      planJson: Helpers.encodePlanEnvelope(plan, steps),
      constraintsJson: '[]',
    });
  }
  const queuedWorkoutId = `queue-${yesterday}`;
  const live = PlaybackReducer.createLiveWorkoutState(queuedWorkoutId, steps);
  pool.run(Contract.syncLivePlayback, {
    id: 'shared-session',
    spaceId,
    activeUserId: userId,
    queuedWorkoutId,
    status: 'playing',
    stepIndex: 0,
    stateJson: JSON.stringify(PlaybackReducer.reduceLiveWorkoutState(live, { type: 'start' })),
    controllerDevice: 'phone',
  });
  const layer = Layer.mergeAll(
    TestHost.layer(),
    Client.ClientSync.layer(pool),
    Layer.mock(WorkoutApi.WorkoutApi, {
      available: false,
      adjust: ({ plan }) => Effect.succeed({ ok: true, plan, steps, swaps: [], warnings: [] }),
    }),
  );
  return { layer, snapshot: () => Queries.readPoolSnapshot(pool) };
}

test('Adjust and Finish early apply to the joined workout and leave today’s queue alone', async () => {
  const { layer, snapshot } = joinedSession([today, yesterday]);
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: today });
      yield* play.click(button('Join live session'));
      yield* play.click(button('Adjust'));
      yield* play.fire(HtmlLocator.label('Adjust mid-workout'), 'input', { value: 'No jumping' });
      yield* play.click(button('Swap now'));
      expect(snapshot().queuedWorkouts.find((row) => row.date === yesterday)?.constraintsJson).toBe(
        '["No jumping"]',
      );
      yield* play.click(button('Finish early'));
      expect(snapshot().sessions[0]).toMatchObject({
        date: yesterday,
        title: 'Yesterday’s workout',
      });
      expect(snapshot().queuedWorkouts.find((row) => row.date === today)).toMatchObject({
        status: 'queued',
        constraintsJson: '[]',
      });
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('a joined workout can finish normally with nothing queued today', async () => {
  const { layer, snapshot } = joinedSession([yesterday]);
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: today });
      yield* play.click(button('Join live session'));
      yield* play.click(button('Skip step'));
      yield* play.click(button('Finish & log workout'));
      expect(snapshot().sessions[0]?.date).toBe(yesterday);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('a shared session missing from the queue can be played and exited without changing today', async () => {
  const { layer, snapshot } = joinedSession([today]);
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: today });
      yield* play.click(button('Join live session'));
      expect(button('Adjust').all(play.root.container)).toHaveLength(0);
      expect(button('Finish early').all(play.root.container)).toHaveLength(0);
      yield* play.click(button('Skip step'));
      expect(button('Pause').all(play.root.container)).toHaveLength(0);
      expect(button('Finish & log workout').all(play.root.container)).toHaveLength(0);
      yield* play.click(button('Back to Today'));
      yield* play.expect(button('Start workout')).toExist();
      expect(snapshot().sessions).toHaveLength(0);
      expect(snapshot().queuedWorkouts[0]?.status).toBe('queued');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('adjusting today after leaving a joined workout keeps the original live session', async () => {
  const { layer, snapshot } = joinedSession([today, yesterday]);
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: today });
      yield* play.click(button('Join live session'));
      yield* play.click(button('Today'));
      const original = snapshot().livePlayback;
      yield* play.click(button('Quick actions'));
      yield* play.click(button('Sore calf'));
      expect(snapshot().queuedWorkouts.find((row) => row.date === today)?.constraintsJson).not.toBe(
        '[]',
      );
      expect(snapshot().livePlayback).toEqual(original);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('web player renders synced Peloton live bike stats when joining a Peloton ride', async () => {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  const { spaceId, userId } = Queries.readPoolSnapshot(pool);
  const rideSteps: ReadonlyArray<PlaybackStep> = [
    {
      index: 0,
      id: 'ride-seg-1',
      blockId: 'ride-1',
      blockKind: 'ride',
      blockTitle: 'Peloton Intervals Ride',
      stepKind: 'ride_segment',
      pacing: 'timed',
      title: 'Seated Climb',
      exerciseId: 'bike-erg',
      motionId: null,
      animationStatus: 'done',
      side: 'both',
      plannedSeconds: 60,
      cues: ['Steady seated torque.'],
      rideTarget: {
        type: 'climb',
        position: 'seated',
        seconds: 60,
        cadenceRpm: [70, 80],
        resistance: [42, 52],
        effort: 'moderate',
      },
      audio: { introCue: 'Seated climb.' },
    },
  ];
  const plan: SessionPlan = {
    id: 'ride-plan-web',
    title: 'Peloton Intervals Ride',
    archetype: 'peloton_ride',
    targetMinutes: 20,
    estimatedSeconds: 1200,
    focusAreas: ['cardio'],
    blocks: [],
  };
  pool.run(Contract.saveQueuedWorkout, {
    id: 'queue-ride-web',
    userId,
    date: today,
    archetype: 'peloton_ride',
    title: plan.title,
    durationMinutes: 20,
    status: 'queued',
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(plan, rideSteps),
    constraintsJson: '[]',
  });
  const started = PlaybackReducer.reduceLiveWorkoutState(
    PlaybackReducer.createLiveWorkoutState('queue-ride-web', rideSteps),
    { type: 'start' },
  );
  pool.run(Contract.syncLivePlayback, {
    id: 'shared-ride',
    spaceId,
    activeUserId: userId,
    queuedWorkoutId: 'queue-ride-web',
    status: 'playing',
    stepIndex: 0,
    stateJson: JSON.stringify({
      ...started,
      bikeStats: {
        sensorStatus: 'connected',
        source: 'bike_plus_usb',
        cadenceRpm: 76,
        resistance: 48,
        outputWatts: 210,
        speedMph: 20.4,
        totalOutputKj: 126,
        distanceMiles: 3.45,
        avgOutputWatts: 195,
        peakOutputWatts: 265,
        avgCadenceRpm: 75,
        avgResistance: 46,
        activeSeconds: 600,
        sampleCount: 1200,
        outputSumWatts: 234_000,
        cadenceSumRpm: 90_000,
        resistanceSum: 55_200,
        permissionNeeded: false,
        error: null,
      },
    }),
    controllerDevice: 'peloton',
  });
  const layer = Layer.mergeAll(
    TestHost.layer(),
    Client.ClientSync.layer(pool),
    WorkoutApi.WorkoutApiNoop,
  );
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: today });
      yield* play.click(button('Join live session'));
      yield* play.expect(Locator.text('Live bike stats')).toExist();
      yield* play.expect(Locator.text('210')).toExist();
      yield* play.expect(Locator.text('Total 126 kJ')).toExist();
      yield* play.expect(Locator.text('Distance 3.45 mi')).toExist();
      expect(Locator.text('Live bike stats').all(play.root.container)).toHaveLength(1);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});
