import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as RepoMealLog from '@repo/fond/repo/meal-log';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/** Append-only server write for a logged meal. */
export const logMealServer = serverChange(Contract.logMeal, {
  group: (input, { db, actor }) =>
    RepoMealLog.findMealLog(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoMealLog.findMealLog(db, actor.organizationId, input.id);
      if (existing) {
        return [RepoMealLog.toChange(existing)];
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.createdMealLog(undefined, { ...input, at: now.toISOString() });
      const stored = yield* RepoMealLog.insertMealLog(
        db,
        RepoMealLog.toRow(record, actor.organizationId),
      );
      return [RepoMealLog.toChange(stored)];
    }),
});

/** Deletes one organization-scoped meal log and emits a sync tombstone. */
export const deleteMealLogServer = serverChange(Contract.deleteMealLog, {
  group: (input, { db, actor }) =>
    RepoMealLog.findMealLog(db, actor.organizationId, input.id).pipe(
      Effect.map((meal) => (meal ? Access.spaceGroup.of(meal.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const meal = yield* RepoMealLog.findMealLog(db, actor.organizationId, input.id);
      if (!meal) {
        return yield* refuse('not-found', 'This meal log does not exist.');
      }
      if (Crud.deletedMealLog(RepoMealLog.toRecord(meal), input.id) !== undefined) {
        return yield* refuse('not-found', 'This meal log does not exist.');
      }
      const removed = yield* RepoMealLog.deleteMealLog(db, meal);
      return [RepoMealLog.toDeleteChange(removed)];
    }),
});

/** Edits title, slot, macros, or notes of an existing logged meal. */
export const updateMealLogServer = serverChange(PersonalContract.updateMealLog, {
  group: (input, { db, actor }) =>
    RepoMealLog.findMealLog(db, actor.organizationId, input.id).pipe(
      Effect.map((meal) => (meal ? Access.spaceGroup.of(meal.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const meal = yield* RepoMealLog.findMealLog(db, actor.organizationId, input.id);
      if (!meal) {
        return yield* refuse('not-found', 'This meal log does not exist.');
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const updated = yield* RepoMealLog.updateMealLog(db, meal, input, now);
      return [RepoMealLog.toChange(updated)];
    }),
});
