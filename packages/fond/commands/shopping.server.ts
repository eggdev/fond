import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as RepoShopping from '@repo/fond/repo/shopping-list';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/** Append-only server write for a shopping list item. */
export const addShoppingItemServer = serverChange(Contract.addShoppingItem, {
  group: (input, { db, actor }) =>
    RepoShopping.findShoppingItem(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoShopping.findShoppingItem(db, actor.organizationId, input.id);
      if (existing) {
        return [RepoShopping.toChange(existing)];
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.createdShoppingItem(undefined, { ...input, at: now.toISOString() });
      const stored = yield* RepoShopping.insertShoppingItem(
        db,
        RepoShopping.toRow(record, actor.organizationId),
      );
      return [RepoShopping.toChange(stored)];
    }),
});

/** Toggles checked state on an existing organization-scoped shopping list item. */
export const toggleShoppingItemServer = serverChange(Contract.toggleShoppingItem, {
  group: (input, { db, actor }) =>
    RepoShopping.findShoppingItem(db, actor.organizationId, input.id).pipe(
      Effect.map((item) => (item ? Access.spaceGroup.of(item.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const item = yield* RepoShopping.findShoppingItem(db, actor.organizationId, input.id);
      if (!item) {
        return yield* refuse('not-found', 'This shopping list item does not exist.');
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const updated = yield* RepoShopping.updateShoppingItemChecked(db, item, input.checked, now);
      return [RepoShopping.toChange(updated)];
    }),
});

/** Deletes one organization-scoped shopping list item and emits a sync tombstone. */
export const removeShoppingItemServer = serverChange(Contract.removeShoppingItem, {
  group: (input, { db, actor }) =>
    RepoShopping.findShoppingItem(db, actor.organizationId, input.id).pipe(
      Effect.map((item) => (item ? Access.spaceGroup.of(item.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const item = yield* RepoShopping.findShoppingItem(db, actor.organizationId, input.id);
      if (!item) {
        return yield* refuse('not-found', 'This shopping list item does not exist.');
      }
      if (Crud.deletedShoppingItem(RepoShopping.toRecord(item), input.id) !== undefined) {
        return yield* refuse('not-found', 'This shopping list item does not exist.');
      }
      const removed = yield* RepoShopping.deleteShoppingItem(db, item);
      return [RepoShopping.toDeleteChange(removed)];
    }),
});

/** Edits name, quantity, aisle, or note on an existing organization-scoped shopping item. */
export const updateShoppingItemServer = serverChange(PersonalContract.updateShoppingItem, {
  group: (input, { db, actor }) =>
    RepoShopping.findShoppingItem(db, actor.organizationId, input.id).pipe(
      Effect.map((item) => (item ? Access.spaceGroup.of(item.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const item = yield* RepoShopping.findShoppingItem(db, actor.organizationId, input.id);
      if (!item) {
        return yield* refuse('not-found', 'This shopping list item does not exist.');
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const updated = yield* RepoShopping.updateShoppingItem(db, item, input, now);
      return [RepoShopping.toChange(updated)];
    }),
});
