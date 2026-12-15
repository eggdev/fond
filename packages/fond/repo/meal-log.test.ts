import { expect, test } from 'bun:test';

import * as MealsServer from '@repo/fond/commands/meals.server';
import * as Contract from '@repo/fond/contract/fond';
import type { MealLog } from '@repo/fond/contract/fond';
import * as MealLogRepo from '@repo/fond/repo/meal-log';
import { fondClient } from '@repo/fond/runtime/client';
import * as TestingFond from '@repo/fond/testing/fond';
import { MealLogById } from '@repo/fond/ui/meal-log';
import { MealLogIds } from '@repo/fond/ui/meal-log-ids';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import * as Actor from '@repo/identity/testing/actor';
import * as Pool from '@repo/sync/runtime/pool';
import { Database } from '@repo/sync/service/database';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Query } from 'effect/ui';

const at = '2026-12-15T12:00:00.000Z';

const sampleMeal: MealLog = {
  id: 'meal-1',
  spaceId: 'general',
  profileId: 'brendan',
  date: '2026-12-15',
  mealSlot: 'lunch',
  title: 'Grilled chicken rice bowl',
  notes: '6 oz chicken breast, 1 cup jasmine rice, avocado',
  kcal: 640,
  proteinG: 54,
  carbsG: 62,
  fatG: 18,
  source: 'photo',
  createdAt: at,
  updatedAt: at,
};

test('MealLog repo round-trips through SQLite with organization isolation and delete', async () => {
  expect(MealLogRepo.toRecord(MealLogRepo.toRow(sampleMeal, 'org-a'))).toEqual(sampleMeal);

  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      yield* MealLogRepo.insertMealLog(db, MealLogRepo.toRow(sampleMeal, 'org-a'));
      const mine = yield* MealLogRepo.findMealLog(db, 'org-a', sampleMeal.id);
      const other = yield* MealLogRepo.findMealLog(db, 'org-b', sampleMeal.id);
      const listed = yield* MealLogRepo.listMealLogs(db, 'org-a');
      const deleted = mine ? yield* MealLogRepo.deleteMealLog(db, mine) : undefined;
      const afterDelete = yield* MealLogRepo.findMealLog(db, 'org-a', sampleMeal.id);
      return { mine, other, listed, deleted, afterDelete };
    }).pipe(Effect.provide(TestingFond.FondDatabaseTest())),
  );

  expect(result.mine && MealLogRepo.toRecord(result.mine)).toEqual(sampleMeal);
  expect(result.other).toBeUndefined();
  expect(result.listed).toHaveLength(1);
  expect(result.deleted?.id).toBe('meal-1');
  expect(result.afterDelete).toBeUndefined();
});

test('logMeal and deleteMealLog work locally with queries and on the server with tombstones', async () => {
  const pool = Pool.createPool(fondClient.localChanges, fondClient.contract, {
    stamps: PoolState.testStamps(at),
  });
  pool.run(Contract.logMeal, {
    id: 'meal-local-1',
    spaceId: 'general',
    profileId: 'brendan',
    date: '2026-12-15',
    mealSlot: 'breakfast',
    title: 'Greek yogurt berry bowl',
    notes: 'Nonfat greek yogurt, blueberries, whey',
    kcal: 380,
    proteinG: 42,
    carbsG: 36,
    fatG: 6,
    source: 'manual',
  });
  // Append-only: repeating the same ID must keep the original meal.
  pool.run(Contract.logMeal, {
    id: 'meal-local-1',
    spaceId: 'general',
    profileId: 'brendan',
    date: '2026-12-15',
    mealSlot: 'dinner',
    title: 'Overwrite attempt',
    notes: '',
    kcal: 999,
    proteinG: 10,
    carbsG: 10,
    fatG: 10,
    source: 'manual',
  });

  const queryLayer = Layer.merge(
    FondQueriesLayer.pipe(Layer.provide(Client.ClientSync.layer(pool))),
    Query.layer(),
  );
  const ids = await Effect.runPromise(
    MealLogIds.get({ spaceId: 'general' }).pipe(Effect.provide(queryLayer)),
  );
  const fetched = await Effect.runPromise(
    MealLogById.get({ id: 'meal-local-1' }).pipe(Effect.provide(queryLayer)),
  );
  expect(ids).toEqual(['meal-local-1']);
  expect(fetched?.title).toBe('Greek yogurt berry bowl');

  pool.run(Contract.deleteMealLog, { id: 'meal-local-1' });
  expect(pool.get(Contract.mealLogRecord, 'meal-local-1')).toBeUndefined();

  const serverResult = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      const insertChanges = yield* MealsServer.logMealServer.run(
        {
          id: 'meal-srv-1',
          spaceId: 'general',
          profileId: 'brendan',
          date: '2026-12-15',
          mealSlot: 'dinner',
          title: 'Shrimp tacos with lime slaw',
          notes: '3 tacos',
          kcal: 560,
          proteinG: 44,
          carbsG: 52,
          fatG: 16,
          source: 'recipe',
          at,
        },
        { db, actor },
      );
      const found = yield* MealLogRepo.findMealLog(db, actor.organizationId, 'meal-srv-1');
      const deleteChanges = yield* MealsServer.deleteMealLogServer.run(
        { id: 'meal-srv-1', at },
        { db, actor },
      );
      const afterDelete = yield* MealLogRepo.findMealLog(db, actor.organizationId, 'meal-srv-1');
      return { insertChanges, found, deleteChanges, afterDelete };
    }).pipe(Effect.provide(TestingFond.FondTest())),
  );

  expect(serverResult.insertChanges[0]).toMatchObject({ action: 'upsert', id: 'meal-srv-1' });
  expect(serverResult.found?.kcal).toBe(560);
  expect(serverResult.deleteChanges[0]).toMatchObject({ action: 'delete', id: 'meal-srv-1' });
  expect(serverResult.afterDelete).toBeUndefined();
});
