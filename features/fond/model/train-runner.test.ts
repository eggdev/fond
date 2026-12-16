import { expect, test } from 'bun:test';

import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import * as TrainHandlers from '@features/fond/model/train-handlers';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import { fondClient } from '@repo/fond/runtime/client';
import type { AuthUser } from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer, Option } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

function createTrainTestPool() {
  const client = Define.clientOf([fondClient]);
  const pool = Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps('2026-12-15T12:00:00.000Z') },
  );
  pool.run(Contract.upsertProfile, {
    id: 'alex',
    spaceId: 'general',
    name: 'Alex',
    role: 'owner',
    initials: 'AL',
    colorSlot: 0,
    phase: 'cut',
    kcalTarget: 2250,
    proteinTarget: 175,
    carbsTarget: 215,
    fatTarget: 70,
    trainingKcalTarget: 2400,
    restKcalTarget: 2100,
    stepsDaily: 8500,
    programId: 'shred-upper-lower-4day',
    avoidList: [],
    setupComplete: true,
  });
  pool.run(PersonalContract.logPersonalWorkout, {
    userId: 'user-private-1',
    date: '2026-12-08',
    programId: 'shred-upper-lower-4day',
    dayKey: 'monday',
    title: 'Upper A — Chest/Back/Arms',
    durationMinutes: 45,
    activeKcal: 270,
    setsJson: JSON.stringify([
      { name: 'Dumbbell floor press', sets: [{ weight: 185, reps: 6, done: true }] },
    ]),
    completedAt: '2026-12-08T18:00:00.000Z',
    exportedToHealth: false,
  });
  return pool;
}

const privateUser: AuthUser = {
  id: 'user-private-1',
  name: 'Alex',
  email: 'alex@example.com',
  organizationId: 'org-1',
};

const privateAuthLayer = Layer.succeed(Auth.AuthClient)({
  getSession: () => Effect.succeed(Option.some(privateUser)),
  signUp: () => Effect.succeed({ ok: false, message: 'No' }),
  signIn: () => Effect.succeed({ ok: false, message: 'No' }),
  signOut: () => Effect.void,
  isAppleAvailable: () => Effect.succeed(false),
  signInWithApple: () => Effect.succeed({ ok: false, message: 'No' }),
  getHouseholdInfo: () => Effect.succeed(Option.none()),
  joinHousehold: () => Effect.succeed({ ok: false, message: 'No' }),
});

test('weekdayKeyForYmd maps ISO dates deterministically and findPriorExerciseWeightReps respects userId privacy', () => {
  expect(TrainHandlers.weekdayKeyForYmd('2026-12-14')).toBe('monday');
  expect(TrainHandlers.weekdayKeyForYmd('2026-12-16')).toBe('wednesday');
  expect(TrainHandlers.weekdayKeyForYmd('2026-12-20')).toBe('sunday');

  const priorOtherUser: PersonalContract.PersonalWorkoutSession = {
    id: 'ws-other',
    userId: 'other-user',
    date: '2026-12-10',
    programId: 'shred-upper-lower-4day',
    dayKey: 'monday',
    title: 'Upper A',
    durationMinutes: 40,
    activeKcal: 240,
    setsJson: JSON.stringify([
      { name: 'Flat bench press', sets: [{ weight: 315, reps: 10, done: true }] },
    ]),
    completedAt: '2026-12-10T18:00:00.000Z',
    exportedToHealth: false,
    updatedAt: '2026-12-10T18:00:00.000Z',
  };
  const priorOwn: PersonalContract.PersonalWorkoutSession = {
    id: 'ws-own',
    userId: 'user-private-1',
    date: '2026-12-09',
    programId: 'shred-upper-lower-4day',
    dayKey: 'monday',
    title: 'Upper A',
    durationMinutes: 42,
    activeKcal: 250,
    setsJson: JSON.stringify([
      { name: 'Flat bench press', sets: [{ weight: 185, reps: 6, done: true }] },
    ]),
    completedAt: '2026-12-09T18:00:00.000Z',
    exportedToHealth: false,
    updatedAt: '2026-12-09T18:00:00.000Z',
  };

  expect(
    TrainHandlers.findPriorExerciseWeightReps(
      [priorOtherUser, priorOwn],
      'user-private-1',
      'Flat bench press',
    ),
  ).toEqual({ weight: '185', reps: '6' });

  expect(
    TrainHandlers.findPriorExerciseWeightReps(
      [priorOtherUser],
      'user-private-1',
      'Flat bench press',
    ),
  ).toBeNull();
});

const TEST_TRAIN_CATALOG: CatalogTypes.FondCatalogPayload = {
  ...CatalogTypes.FALLBACK_CATALOG,
  programs: [
    {
      id: 'shred-upper-lower-4day',
      name: '4-Day Upper/Lower',
      description: 'Strength',
      training_days: ['monday'],
      zone2_days: [],
      schedule: { monday: 'upper-a' },
      days: {
        'upper-a': {
          id: 'upper-a',
          name: 'Upper A',
          weekday: 'monday',
          kind: 'lifting',
        },
      },
    },
  ],
};

test('Fond Workout Runner pre-fills progressive overload, manages rest timer, and writes only to private Personal records', async () => {
  const pool = createTrainTestPool();
  const Harness = Component.define(Fond.fondDefinition)
    .make({
      ...Fond.fondLogic,
      view: (h, model) =>
        h.el('div').children(`${model.workoutRunner?.title ?? 'idle'}:${model.trainBanner ?? ''}`),
    })
    .pipe(Component.provide(Fond.fondLayers));

  const runEffect = Effect.gen(function* () {
    const mounted = yield* TestHost.mount(Harness, {
      section: 'train',
      activeProfileId: 'alex',
    });
    yield* TestHost.settle;

    mounted.send(Messages.FondMessage.CatalogLoaded({ catalog: TEST_TRAIN_CATALOG }));
    yield* TestHost.settle;

    mounted.send(Messages.FondMessage.StartedWorkout({ dayKey: 'monday' }));
    yield* TestHost.settle;

    const firstSet = mounted.model()?.workoutRunner?.exercises[0]?.sets[0];
    expect(firstSet?.weight).toBe('185');
    expect(firstSet?.reps).toBe('6');

    mounted.send(
      Messages.FondMessage.AdjustedWorkoutSetWeight({ exIndex: 0, setIndex: 0, delta: 5 }),
    );
    mounted.send(Messages.FondMessage.ToggledWorkoutSet({ exIndex: 0, setIndex: 0 }));
    yield* TestHost.settle;

    const afterToggle = mounted.model()?.workoutRunner;
    expect(afterToggle?.exercises[0]?.sets[0]?.weight).toBe('190');
    expect(afterToggle?.restRunning).toBe(true);
    expect(afterToggle?.restSecondsLeft).toBeGreaterThan(0);

    mounted.send(Messages.FondMessage.SkippedWorkoutRest());
    mounted.send(Messages.FondMessage.FinishedWorkout());
    yield* TestHost.settle;

    expect(mounted.model()?.workoutRunner).toBeNull();
    expect(mounted.model()?.trainBanner).toContain('Saved Upper A (15 min)');
  });

  await Effect.runPromise(
    Effect.scoped(runEffect).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), privateAuthLayer),
      ),
    ),
  );

  expect(pool.ids(Contract.dailyCheckinRecord)).toHaveLength(0);
  expect(pool.ids(PersonalContract.personalWorkoutSessionRecord)).toHaveLength(2);
  const vitalsIds = pool.ids(PersonalContract.personalDailyVitalsRecord);
  expect(vitalsIds.length).toBeGreaterThan(0);
  const latestVitals = pool.get(PersonalContract.personalDailyVitalsRecord, vitalsIds[0] ?? '');
  expect(latestVitals?.userId).toBe('user-private-1');
  expect(latestVitals?.workoutDone).toBe(true);
});
