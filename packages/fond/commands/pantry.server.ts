import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as RepoPantry from '@repo/fond/repo/pantry-item';
import { serverChange } from '@repo/sync/commands/server-change.server';
import * as Change from '@repo/sync/contract/change';
import { Clock, Effect } from 'effect';

/** Append-only server write for a pantry lot. */
export const addPantryItemServer = serverChange(Contract.addPantryItem, {
  group: (input, { db, actor }) =>
    RepoPantry.findPantryItem(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoPantry.findPantryItem(db, actor.organizationId, input.id);
      if (existing) {
        return [RepoPantry.toChange(existing)];
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.createdPantryItem(undefined, { ...input, at: now.toISOString() });
      const stored = yield* RepoPantry.insertPantryItem(
        db,
        RepoPantry.toRow(record, actor.organizationId),
      );
      return [RepoPantry.toChange(stored)];
    }),
});

/** Updates fields on an existing organization-scoped pantry lot. */
export const updatePantryItemServer = serverChange(Contract.updatePantryItem, {
  group: (input, { db, actor }) =>
    RepoPantry.findPantryItem(db, actor.organizationId, input.id).pipe(
      Effect.map((item) => (item ? Access.spaceGroup.of(item.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const item = yield* RepoPantry.findPantryItem(db, actor.organizationId, input.id);
      if (!item) {
        return yield* refuse('not-found', 'This pantry lot does not exist.');
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const updated = yield* RepoPantry.updatePantryItem(db, item, input, now);
      return [RepoPantry.toChange(updated)];
    }),
});

/** Deletes one organization-scoped pantry lot and emits a sync tombstone. */
export const removePantryItemServer = serverChange(Contract.removePantryItem, {
  group: (input, { db, actor }) =>
    RepoPantry.findPantryItem(db, actor.organizationId, input.id).pipe(
      Effect.map((item) => (item ? Access.spaceGroup.of(item.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const item = yield* RepoPantry.findPantryItem(db, actor.organizationId, input.id);
      if (!item) {
        return yield* refuse('not-found', 'This pantry lot does not exist.');
      }
      if (Crud.deletedPantryItem(RepoPantry.toRecord(item), input.id) !== undefined) {
        return yield* refuse('not-found', 'This pantry lot does not exist.');
      }
      const removed = yield* RepoPantry.removePantryItem(db, item);
      return [
        Change.deleteChange(Contract.pantryItemRecord, RepoPantry.toRecord(removed), {
          organizationId: actor.organizationId,
        }),
      ];
    }),
});
