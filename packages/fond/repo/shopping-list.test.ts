import { expect, test } from 'bun:test';

import * as ShoppingServer from '@repo/fond/commands/shopping.server';
import * as Contract from '@repo/fond/contract/fond';
import type { ShoppingListItem } from '@repo/fond/contract/fond';
import * as ShoppingRepo from '@repo/fond/repo/shopping-list';
import { fondClient } from '@repo/fond/runtime/client';
import * as TestingFond from '@repo/fond/testing/fond';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import { ShoppingItemById } from '@repo/fond/ui/shopping-item';
import { ShoppingItemIds } from '@repo/fond/ui/shopping-item-ids';
import * as Actor from '@repo/identity/testing/actor';
import * as Pool from '@repo/sync/runtime/pool';
import { Database } from '@repo/sync/service/database';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Query } from 'effect/ui';

const at = '2026-12-15T12:00:00.000Z';
const later = '2026-12-15T12:05:00.000Z';

const sampleItem: ShoppingListItem = {
  id: 'shop-1',
  spaceId: 'general',
  name: 'Shaved steak',
  quantity: '1 lb',
  aisle: 'meat',
  checked: false,
  note: 'For cheesesteak bowls',
  addedBy: 'brendan',
  createdAt: at,
  updatedAt: at,
};

test('ShoppingListItem repo round-trips through SQLite with org/space isolation, toggle, and delete', async () => {
  expect(ShoppingRepo.toRecord(ShoppingRepo.toRow(sampleItem, 'org-a'))).toEqual(sampleItem);

  const secondItem: ShoppingListItem = {
    ...sampleItem,
    id: 'shop-2',
    spaceId: 'other-space',
    name: 'Limes',
    quantity: '4',
    aisle: 'produce',
    createdAt: later,
    updatedAt: later,
  };

  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      yield* ShoppingRepo.insertShoppingItem(db, ShoppingRepo.toRow(sampleItem, 'org-a'));
      yield* ShoppingRepo.insertShoppingItem(db, ShoppingRepo.toRow(secondItem, 'org-a'));
      const mine = yield* ShoppingRepo.findShoppingItem(db, 'org-a', sampleItem.id);
      const other = yield* ShoppingRepo.findShoppingItem(db, 'org-b', sampleItem.id);
      const allOrg = yield* ShoppingRepo.listShoppingItems(db, 'org-a');
      const onlyGeneral = yield* ShoppingRepo.listShoppingItems(db, 'org-a', 'general');
      const toggled = mine
        ? yield* ShoppingRepo.updateShoppingItemChecked(db, mine, true, new Date(later))
        : undefined;
      const deleted = toggled ? yield* ShoppingRepo.deleteShoppingItem(db, toggled) : undefined;
      const afterDelete = yield* ShoppingRepo.findShoppingItem(db, 'org-a', sampleItem.id);
      return { mine, other, allOrg, onlyGeneral, toggled, deleted, afterDelete };
    }).pipe(Effect.provide(TestingFond.FondDatabaseTest())),
  );

  expect(result.mine && ShoppingRepo.toRecord(result.mine)).toEqual(sampleItem);
  expect(result.other).toBeUndefined();
  expect(result.allOrg).toHaveLength(2);
  expect(result.onlyGeneral.map((item) => item.id)).toEqual(['shop-1']);
  expect(result.toggled?.checked).toBe(true);
  expect(result.deleted?.id).toBe('shop-1');
  expect(result.afterDelete).toBeUndefined();
});

test('addShoppingItem, toggleShoppingItem, and removeShoppingItem work locally with queries and on server with tombstones', async () => {
  const pool = Pool.createPool(fondClient.localChanges, fondClient.contract, {
    stamps: PoolState.testStamps(at),
  });
  pool.run(Contract.addShoppingItem, {
    id: 'shop-local-1',
    spaceId: 'general',
    name: 'Limes',
    quantity: '4',
    aisle: 'produce',
    checked: false,
    note: 'Fresh for tacos',
    addedBy: 'brendan',
  });
  // Append-only: repeating the same ID must keep the original item.
  pool.run(Contract.addShoppingItem, {
    id: 'shop-local-1',
    spaceId: 'general',
    name: 'Overwrite attempt',
    quantity: '99',
    aisle: 'other',
    checked: true,
    note: '',
    addedBy: 'brendan',
  });

  const queryLayer = Layer.merge(
    FondQueriesLayer.pipe(Layer.provide(Client.ClientSync.layer(pool))),
    Query.layer(),
  );
  const ids = await Effect.runPromise(
    ShoppingItemIds.get({ spaceId: 'general' }).pipe(Effect.provide(queryLayer)),
  );
  const fetched = await Effect.runPromise(
    ShoppingItemById.get({ id: 'shop-local-1' }).pipe(Effect.provide(queryLayer)),
  );
  expect(ids).toEqual(['shop-local-1']);
  expect(fetched?.name).toBe('Limes');
  expect(fetched?.checked).toBe(false);

  pool.run(Contract.toggleShoppingItem, { id: 'shop-local-1', checked: true });
  expect(pool.get(Contract.shoppingListItemRecord, 'shop-local-1')?.checked).toBe(true);

  pool.run(Contract.removeShoppingItem, { id: 'shop-local-1' });
  expect(pool.get(Contract.shoppingListItemRecord, 'shop-local-1')).toBeUndefined();

  const serverResult = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      const insertChanges = yield* ShoppingServer.addShoppingItemServer.run(
        {
          id: 'shop-srv-1',
          spaceId: 'general',
          name: 'Greek yogurt',
          quantity: '32 oz',
          aisle: 'dairy',
          checked: false,
          note: '0% plain',
          addedBy: 'brendan',
          at,
        },
        { db, actor },
      );
      const toggleChanges = yield* ShoppingServer.toggleShoppingItemServer.run(
        { id: 'shop-srv-1', checked: true, at: later },
        { db, actor },
      );
      const found = yield* ShoppingRepo.findShoppingItem(db, actor.organizationId, 'shop-srv-1');
      const deleteChanges = yield* ShoppingServer.removeShoppingItemServer.run(
        { id: 'shop-srv-1', at: later },
        { db, actor },
      );
      const afterDelete = yield* ShoppingRepo.findShoppingItem(
        db,
        actor.organizationId,
        'shop-srv-1',
      );
      return { insertChanges, toggleChanges, found, deleteChanges, afterDelete };
    }).pipe(Effect.provide(TestingFond.FondTest())),
  );

  expect(serverResult.insertChanges[0]).toMatchObject({ action: 'upsert', id: 'shop-srv-1' });
  expect(serverResult.toggleChanges[0]).toMatchObject({ action: 'upsert', id: 'shop-srv-1' });
  expect(serverResult.found?.checked).toBe(true);
  expect(serverResult.deleteChanges[0]).toMatchObject({ action: 'delete', id: 'shop-srv-1' });
  expect(serverResult.afterDelete).toBeUndefined();
});
