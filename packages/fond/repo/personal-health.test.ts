import { expect, test } from 'bun:test';

import * as BlueprintServer from '@repo/fond/commands/blueprint.server';
import * as MealPlanServer from '@repo/fond/commands/meal-plan.server';
import * as MealsServer from '@repo/fond/commands/meals.server';
import * as PersonalHealthServer from '@repo/fond/commands/personal-health.server';
import * as ProfileServer from '@repo/fond/commands/profiles.server';
import * as ShoppingServer from '@repo/fond/commands/shopping.server';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as ProfileRepo from '@repo/fond/repo/household-profile';
import * as MealLogRepo from '@repo/fond/repo/meal-log';
import * as MealPlanRepo from '@repo/fond/repo/meal-plan';
import * as MealVoteRepo from '@repo/fond/repo/meal-vote';
import * as VitalsRepo from '@repo/fond/repo/personal-vitals';
import * as WorkoutRepo from '@repo/fond/repo/personal-workouts';
import * as ShoppingRepo from '@repo/fond/repo/shopping-list';
import * as TestingFond from '@repo/fond/testing/fond';
import * as Actor from '@repo/identity/testing/actor';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import { Database } from '@repo/sync/service/database';
import type { Outbox } from '@repo/sync/service/jobs';
import type { SyncGroups } from '@repo/sync/service/sync-groups';
import { Effect } from 'effect';

const at = '2026-12-15T12:00:00.000Z';

function server<A, E>(program: Effect.Effect<A, E, Database | Outbox | SyncGroups>) {
  return Effect.runPromise(program.pipe(Effect.provide(TestingFond.FondTest())));
}

test('personal daily vitals and workouts stay isolated per user on EngineGroups.userGroup', async () => {
  const userA = { ...Actor.testActor, userId: 'user-a' };
  const userB = { ...Actor.testActor, userId: 'user-b' };

  const result = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const vitalsChanges = yield* PersonalHealthServer.savePersonalVitalsServer.run(
        {
          id: 'vitals:user-a:2026-12-15',
          userId: userA.userId,
          date: '2026-12-15',
          weightLb: 178.4,
          bodyFatPct: 14.2,
          steps: 9100,
          activeKcal: 480,
          restingKcal: 1750,
          sleepHours: 7.5,
          waterOz: 64,
          restingHrBpm: 54,
          hrvMs: 72,
          creatineDone: true,
          workoutDone: false,
          zone2Done: true,
          source: 'healthkit',
          healthSyncedAt: at,
          at,
        },
        { db, actor: userA },
      );

      // Even if userB spoofs userId in payload, server binds to actor.userId and userGroup(userB).
      const spoofedChanges = yield* PersonalHealthServer.savePersonalVitalsServer.run(
        {
          id: 'vitals:user-b:2026-12-15',
          userId: userA.userId,
          date: '2026-12-15',
          weightLb: 205,
          bodyFatPct: null,
          steps: 3200,
          activeKcal: null,
          restingKcal: null,
          sleepHours: 6,
          waterOz: 24,
          restingHrBpm: null,
          hrvMs: null,
          creatineDone: false,
          workoutDone: false,
          zone2Done: false,
          source: 'manual',
          healthSyncedAt: null,
          at,
        },
        { db, actor: userB },
      );

      const workoutChanges = yield* PersonalHealthServer.logPersonalWorkoutServer.run(
        {
          id: 'wk-a-1',
          userId: userA.userId,
          date: '2026-12-15',
          programId: 'upper-lower-4d',
          dayKey: 'tue',
          title: 'Upper Strength A',
          durationMinutes: 46,
          activeKcal: 360,
          setsJson: '[]',
          completedAt: at,
          exportedToHealth: true,
          at,
        },
        { db, actor: userA },
      );

      const listA = yield* VitalsRepo.listPersonalVitals(db, userA.organizationId, userA.userId);
      const listB = yield* VitalsRepo.listPersonalVitals(db, userB.organizationId, userB.userId);
      const workoutsA = yield* WorkoutRepo.listPersonalWorkouts(
        db,
        userA.organizationId,
        userA.userId,
      );
      const workoutsB = yield* WorkoutRepo.listPersonalWorkouts(
        db,
        userB.organizationId,
        userB.userId,
      );

      return { vitalsChanges, spoofedChanges, workoutChanges, listA, listB, workoutsA, workoutsB };
    }),
  );

  expect(PersonalContract.personalDailyVitalsRecord.groups[0]?.prefix).toBe('user');
  expect(PersonalContract.personalWorkoutSessionRecord.groups[0]?.prefix).toBe('user');
  expect(result.vitalsChanges[0]?.groups).toEqual([EngineGroups.userGroup.of(userA.userId)]);
  expect(result.spoofedChanges[0]?.groups).toEqual([EngineGroups.userGroup.of(userB.userId)]);
  expect(result.workoutChanges[0]?.groups).toEqual([EngineGroups.userGroup.of(userA.userId)]);
  expect(result.listA).toHaveLength(1);
  expect(result.listA[0]?.weightLb).toBe(178.4);
  expect(result.listB).toHaveLength(1);
  expect(result.listB[0]?.userId).toBe(userB.userId);
  expect(result.workoutsA).toHaveLength(1);
  expect(result.workoutsB).toHaveLength(0);
});

test('meal plan slots, meal log updates, clear vote, shopping updates, and profile delete guard work', async () => {
  const actor = Actor.testActor;
  const result = await server(
    Effect.gen(function* () {
      const db = yield* Database;

      yield* MealPlanServer.assignMealPlanSlotServer.run(
        {
          id: 'plan:2026-12-14:mon:dinner',
          spaceId: 'general',
          weekOf: '2026-12-14',
          dayKey: 'mon',
          mealSlot: 'dinner',
          recipeId: 'chicken-rice-bowl',
          servings: 2,
          assignedBy: 'alex',
          at,
        },
        { db, actor },
      );
      const savedSlots = yield* MealPlanRepo.listMealPlanSlots(db, actor.organizationId, 'general');
      const clearedSlot = yield* MealPlanServer.clearMealPlanSlotServer.run(
        { id: 'plan:2026-12-14:mon:dinner', at },
        { db, actor },
      );

      yield* MealsServer.logMealServer.run(
        {
          id: 'meal-edit-1',
          spaceId: 'general',
          profileId: 'alex',
          date: '2026-12-15',
          mealSlot: 'lunch',
          title: 'Chicken bowl',
          notes: '',
          kcal: 540,
          proteinG: 48,
          carbsG: 50,
          fatG: 14,
          source: 'manual',
          at,
        },
        { db, actor },
      );
      yield* MealsServer.updateMealLogServer.run(
        {
          id: 'meal-edit-1',
          mealSlot: 'dinner',
          title: 'Chicken thigh bowl',
          notes: 'Extra rice',
          kcal: 640,
          proteinG: 52,
          carbsG: 65,
          fatG: 18,
          at,
        },
        { db, actor },
      );
      const updatedMeal = yield* MealLogRepo.findMealLog(db, actor.organizationId, 'meal-edit-1');

      yield* BlueprintServer.castMealVoteServer.run(
        {
          id: 'vote-1',
          spaceId: 'general',
          weekOf: '2026-12-14',
          profileId: 'alex',
          recipeId: 'chicken-rice-bowl',
          vote: 'craving',
          at,
        },
        { db, actor },
      );
      const clearedVote = yield* BlueprintServer.clearMealVoteServer.run(
        { id: 'vote-1', at },
        { db, actor },
      );
      const afterVoteDelete = yield* MealVoteRepo.findMealVote(db, actor.organizationId, 'vote-1');

      yield* ShoppingServer.addShoppingItemServer.run(
        {
          id: 'shop-1',
          spaceId: 'general',
          name: 'Eggs',
          quantity: '1 dozen',
          aisle: 'dairy',
          checked: false,
          note: '',
          addedBy: 'alex',
          at,
        },
        { db, actor },
      );
      yield* ShoppingServer.updateShoppingItemServer.run(
        {
          id: 'shop-1',
          name: 'Pasture eggs',
          quantity: '2 dozen',
          aisle: 'dairy',
          note: 'Large',
          at,
        },
        { db, actor },
      );
      const updatedShop = yield* ShoppingRepo.findShoppingItem(db, actor.organizationId, 'shop-1');

      yield* ProfileServer.upsertProfileServer.run(
        {
          id: 'p1',
          spaceId: 'general',
          name: 'Alex',
          role: 'owner',
          initials: 'AL',
          colorSlot: 1,
          phase: 'recomp',
          kcalTarget: 2400,
          proteinTarget: 180,
          carbsTarget: 240,
          fatTarget: 75,
          trainingKcalTarget: 2550,
          restKcalTarget: 2250,
          stepsDaily: 9000,
          programId: 'upper-lower-4d',
          avoidList: [],
          setupComplete: true,
          at,
        },
        { db, actor },
      );
      const blockedDelete = yield* ProfileServer.deleteProfileServer.run(
        { id: 'p1', at },
        { db, actor },
      );
      yield* ProfileServer.upsertProfileServer.run(
        {
          id: 'p2',
          spaceId: 'general',
          name: 'Sam',
          role: 'member',
          initials: 'SA',
          colorSlot: 2,
          phase: 'maintain',
          kcalTarget: 2000,
          proteinTarget: 140,
          carbsTarget: 200,
          fatTarget: 65,
          trainingKcalTarget: 2100,
          restKcalTarget: 1900,
          stepsDaily: 8000,
          programId: 'upper-lower-4d',
          avoidList: [],
          setupComplete: true,
          at,
        },
        { db, actor },
      );
      const deletedSecond = yield* ProfileServer.deleteProfileServer.run(
        { id: 'p2', at },
        { db, actor },
      );
      const remainingProfiles = yield* ProfileRepo.listHouseholdProfiles(
        db,
        actor.organizationId,
        'general',
      );

      return {
        savedSlots,
        clearedSlot,
        updatedMeal,
        clearedVote,
        afterVoteDelete,
        updatedShop,
        blockedDelete,
        deletedSecond,
        remainingProfiles,
      };
    }),
  );

  expect(result.savedSlots).toHaveLength(1);
  expect(result.clearedSlot[0]?.action).toBe('delete');
  expect(result.updatedMeal?.title).toBe('Chicken thigh bowl');
  expect(result.updatedMeal?.kcal).toBe(640);
  expect(result.clearedVote[0]?.action).toBe('delete');
  expect(result.afterVoteDelete).toBeUndefined();
  expect(result.updatedShop?.quantity).toBe('2 dozen');
  expect(result.blockedDelete).toHaveLength(0);
  expect(result.deletedSecond[0]?.action).toBe('delete');
  expect(result.remainingProfiles.map((p) => p.id)).toEqual(['p1']);
});
