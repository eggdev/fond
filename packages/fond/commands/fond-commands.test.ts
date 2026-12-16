import { expect, test } from 'bun:test';

import * as BlueprintServer from '@repo/fond/commands/blueprint.server';
import * as PantryServer from '@repo/fond/commands/pantry.server';
import * as ProfileServer from '@repo/fond/commands/profiles.server';
import * as Contract from '@repo/fond/contract/fond';
import * as CheckinRepo from '@repo/fond/repo/daily-checkin';
import * as ProfileRepo from '@repo/fond/repo/household-profile';
import * as MealVoteRepo from '@repo/fond/repo/meal-vote';
import * as PantryRepo from '@repo/fond/repo/pantry-item';
import { fondClient } from '@repo/fond/runtime/client';
import * as TestingFond from '@repo/fond/testing/fond';
import { PantryItemIds } from '@repo/fond/ui/pantry-item-ids';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import * as Actor from '@repo/identity/testing/actor';
import * as Pool from '@repo/sync/runtime/pool';
import { Database } from '@repo/sync/service/database';
import type { Outbox } from '@repo/sync/service/jobs';
import type { SyncGroups } from '@repo/sync/service/sync-groups';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Query } from 'effect/ui';

const at = '2026-12-14T12:00:00.000Z';

function server<A, E>(program: Effect.Effect<A, E, Database | Outbox | SyncGroups>) {
  return Effect.runPromise(program.pipe(Effect.provide(TestingFond.FondTest())));
}

test('addPantryItem is append-only and never overwrites an existing lot', async () => {
  const pool = Pool.createPool(fondClient.localChanges, fondClient.contract, {
    stamps: PoolState.testStamps(at),
  });
  pool.run(Contract.addPantryItem, {
    id: 'lot-1',
    spaceId: 'general',
    itemId: 'chicken-breast',
    displayName: 'Chicken breast',
    rawInput: 'chicken breast',
    storage: 'freezer',
    amount: 680,
    unit: 'g',
    level: 'full',
    matchStatus: 'verified',
    addedBy: 'brendan',
  });
  pool.run(Contract.addPantryItem, {
    id: 'lot-1',
    spaceId: 'general',
    itemId: 'shrimp',
    displayName: 'Overwrite attempt',
    rawInput: 'shrimp',
    storage: 'fridge',
    amount: 100,
    unit: 'g',
    level: 'low',
    matchStatus: 'verified',
    addedBy: 'brendan',
  });
  expect(pool.get(Contract.pantryItemRecord, 'lot-1')?.itemId).toBe('chicken-breast');

  const layer = Layer.merge(
    FondQueriesLayer.pipe(Layer.provide(Client.ClientSync.layer(pool))),
    Query.layer(),
  );
  const ids = await Effect.runPromise(
    PantryItemIds.get({ spaceId: 'general' }).pipe(Effect.provide(layer)),
  );
  expect(ids).toEqual(['lot-1']);
});

test('server commands persist pantry, profile, checkin, and meal votes with tombstones on delete', async () => {
  const result = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      yield* PantryServer.addPantryItemServer.run(
        {
          id: 'lot-a',
          spaceId: 'general',
          itemId: 'custom:tortilla-chips',
          displayName: 'Tortilla chips',
          rawInput: 'tortilla chips',
          storage: 'pantry',
          amount: 1,
          unit: 'bag',
          level: 'full',
          matchStatus: 'needs-review',
          suggestedItemId: 'flour-tortilla',
          suggestedName: 'flour tortillas, 8 inch',
          confidence: 0.6,
          addedBy: 'brendan',
          at,
        },
        { db, actor },
      );
      yield* PantryServer.updatePantryItemServer.run(
        {
          id: 'lot-a',
          level: 'half',
          matchStatus: 'custom',
          suggestedItemId: null,
          suggestedName: null,
          at,
        },
        { db, actor },
      );
      const updated = yield* PantryRepo.findPantryItem(db, actor.organizationId, 'lot-a');
      const deleteChanges = yield* PantryServer.removePantryItemServer.run(
        { id: 'lot-a', at },
        { db, actor },
      );
      const afterDelete = yield* PantryRepo.findPantryItem(db, actor.organizationId, 'lot-a');

      yield* ProfileServer.upsertProfileServer.run(
        {
          id: 'brendan',
          spaceId: 'general',
          name: 'Brendan',
          role: 'owner',
          initials: 'B',
          colorSlot: 0,
          phase: 'cut',
          kcalTarget: 2250,
          proteinTarget: 175,
          carbsTarget: 215,
          fatTarget: 70,
          trainingKcalTarget: 2400,
          restKcalTarget: 2100,
          stepsDaily: 8000,
          programId: 'shred-upper-lower-4day',
          avoidList: ['pork'],
          setupComplete: true,
          at,
        },
        { db, actor },
      );
      yield* BlueprintServer.saveCheckinServer.run(
        {
          id: 'brendan:2026-12-14',
          spaceId: 'general',
          profileId: 'brendan',
          date: '2026-12-14',
          weightLb: 183.5,
          steps: 9100,
          proteinHit: true,
          kcalHit: true,
          creatine: true,
          sleepHours: 8,
          workoutDone: true,
          zone2Done: false,
          at,
        },
        { db, actor },
      );
      yield* BlueprintServer.castMealVoteServer.run(
        {
          id: '2026-12-14:brendan:shrimp-tacos-lime-slaw',
          spaceId: 'general',
          weekOf: '2026-12-14',
          profileId: 'brendan',
          recipeId: 'shrimp-tacos-lime-slaw',
          vote: 'craving',
          at,
        },
        { db, actor },
      );

      return {
        updated,
        deleteChanges,
        afterDelete,
        profile: yield* ProfileRepo.findHouseholdProfile(db, actor.organizationId, 'brendan'),
        checkin: yield* CheckinRepo.findDailyCheckin(
          db,
          actor.organizationId,
          'brendan:2026-12-14',
        ),
        vote: yield* MealVoteRepo.findMealVote(
          db,
          actor.organizationId,
          '2026-12-14:brendan:shrimp-tacos-lime-slaw',
        ),
      };
    }),
  );

  expect(result.updated).toMatchObject({
    level: 'half',
    matchStatus: 'custom',
    suggestedItemId: null,
  });
  expect(result.deleteChanges[0]).toMatchObject({ action: 'delete', id: 'lot-a' });
  expect(result.afterDelete).toBeUndefined();
  expect(result.profile?.proteinTarget).toBe(175);
  expect(result.checkin?.workoutDone).toBe(true);
  expect(result.vote?.vote).toBe('craving');
});
