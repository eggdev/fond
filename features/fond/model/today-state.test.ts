import { expect, test } from 'bun:test';

import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import * as TodayState from '@features/fond/model/today-state';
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

test('TodayState switches training vs rest kcal targets and formats weight in lb or kg', () => {
  const profile: Contract.HouseholdProfile = {
    id: 'alex',
    spaceId: 'general',
    name: 'Alex',
    role: 'owner',
    initials: 'AL',
    colorSlot: 0,
    phase: 'recomp',
    kcalTarget: 2400,
    proteinTarget: 180,
    carbsTarget: 240,
    fatTarget: 75,
    trainingKcalTarget: 2600,
    restKcalTarget: 2100,
    stepsDaily: 9000,
    programId: 'shred-upper-lower-4day',
    avoidList: ['pork'],
    setupComplete: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const program = {
    id: 'shred-upper-lower-4day',
    name: '4-Day Upper/Lower',
    description: 'Strength',
    training_days: ['monday', 'tuesday'],
    zone2_days: ['wednesday'],
    schedule: { monday: 'upper-a', wednesday: 'zone2' },
    days: {
      'upper-a': { id: 'upper-a', name: 'Upper A', weekday: 'monday', kind: 'lifting' },
      zone2: { id: 'zone2', name: 'Zone 2 Ride', weekday: 'wednesday', kind: 'zone2' },
    },
  };

  // 2026-12-14 is Monday (training day), 2026-12-16 is Wednesday (rest/zone2 day)
  const mon = TodayState.resolveDailyTargets(profile, program, '2026-12-14');
  const wed = TodayState.resolveDailyTargets(profile, program, '2026-12-16');
  expect(mon.isTrainingDay).toBe(true);
  expect(mon.kcalTarget).toBe(2600);
  expect(wed.isTrainingDay).toBe(false);
  expect(wed.isZone2Day).toBe(true);
  expect(wed.kcalTarget).toBe(2100);

  expect(TodayState.formatWeightForUnit(180, 'lb')).toBe('180.0 lb');
  expect(TodayState.formatWeightForUnit(220.462, 'kg')).toBe('100.0 kg');
});

test('signed-in user vitals and hydration write only to private PersonalDailyVitals, never shared DailyCheckin', async () => {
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

  const user: AuthUser = {
    id: 'user-private-1',
    name: 'Alex',
    email: 'alex@example.com',
    organizationId: 'org-1',
  };
  const authLayer = Layer.succeed(Auth.AuthClient)({
    getSession: () => Effect.succeed(Option.some(user)),
    signUp: () => Effect.succeed({ ok: false, message: 'No' }),
    signIn: () => Effect.succeed({ ok: false, message: 'No' }),
    signOut: () => Effect.void,
    isAppleAvailable: () => Effect.succeed(false),
    signInWithApple: () => Effect.succeed({ ok: false, message: 'No' }),
    getHouseholdInfo: () => Effect.succeed(Option.none()),
    joinHousehold: () => Effect.succeed({ ok: false, message: 'No' }),
  });

  const Harness = Component.define(Fond.fondDefinition)
    .make({
      ...Fond.fondLogic,
      view: (h, model) =>
        h.el('div').children(`${model.weightUnit}:${model.biometricsSaved ?? ''}`),
    })
    .pipe(Component.provide(Fond.fondLayers));

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(Harness, {
          section: 'today',
          activeProfileId: 'alex',
        });
        yield* TestHost.settle;

        mounted.send(Messages.FondMessage.AddedWaterOz({ deltaOz: 8 }));
        yield* TestHost.settle;

        mounted.send(Messages.FondMessage.OpenedVitalsModal());
        mounted.send(Messages.FondMessage.UpdatedWeightDraft({ value: '179.4' }));
        mounted.send(Messages.FondMessage.UpdatedStepsDraft({ value: '9250' }));
        mounted.send(Messages.FondMessage.UpdatedVitalsDraft({ field: 'sleep', value: '7.5' }));
        mounted.send(Messages.FondMessage.SavedCheckinForm());
        yield* TestHost.settle;

        mounted.send(Messages.FondMessage.ToggledCheckinHabit({ field: 'creatine', value: true }));
        yield* TestHost.settle;

        // Shared space DailyCheckin stays completely clean; private PersonalDailyVitals holds everything
        expect(pool.ids(Contract.dailyCheckinRecord)).toHaveLength(0);
        const vitalsIds = pool.ids(PersonalContract.personalDailyVitalsRecord);
        expect(vitalsIds).toHaveLength(1);
        const record = pool.get(PersonalContract.personalDailyVitalsRecord, vitalsIds[0] ?? '');
        expect(record?.userId).toBe(user.id);
        expect(record?.weightLb).toBe(179.4);
        expect(record?.steps).toBe(9250);
        expect(record?.sleepHours).toBe(7.5);
        expect(record?.waterOz).toBe(8);
        expect(record?.creatineDone).toBe(true);

        // Full profile editor updates targets cleanly
        mounted.send(Messages.FondMessage.OpenedProfileEditor({ profileId: 'alex' }));
        mounted.send(
          Messages.FondMessage.UpdatedProfileDraft({ field: 'trainingKcal', value: '2750' }),
        );
        mounted.send(
          Messages.FondMessage.UpdatedProfileDraft({ field: 'avoids', value: 'pork, dairy' }),
        );
        mounted.send(Messages.FondMessage.SavedProfileEditor());
        yield* TestHost.settle;

        const updatedProfile = pool.get(Contract.householdProfileRecord, 'alex');
        expect(updatedProfile?.trainingKcalTarget).toBe(2750);
        expect(updatedProfile?.avoidList).toEqual(['pork', 'dairy']);
      }),
    ).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), authLayer)),
    ),
  );
});
