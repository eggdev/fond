import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as RepoMealPlan from '@repo/fond/repo/meal-plan';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/** Assigns a recipe to a weekly household meal plan slot. */
export const assignMealPlanSlotServer = serverChange(PersonalContract.assignMealPlanSlot, {
  group: (input, { db, actor }) =>
    RepoMealPlan.findMealPlanSlot(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoMealPlan.findMealPlanSlot(db, actor.organizationId, input.id);
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.assignedMealPlanSlot(
        existing ? RepoMealPlan.toRecord(existing) : undefined,
        {
          ...input,
          at: now.toISOString(),
        },
      );
      const stored = yield* RepoMealPlan.upsertMealPlanSlot(
        db,
        RepoMealPlan.toRow(record, actor.organizationId),
      );
      return [RepoMealPlan.toChange(stored)];
    }),
});

/** Deletes a household weekly meal plan slot and emits a sync tombstone. */
export const clearMealPlanSlotServer = serverChange(PersonalContract.clearMealPlanSlot, {
  group: (input, { db, actor }) =>
    RepoMealPlan.findMealPlanSlot(db, actor.organizationId, input.id).pipe(
      Effect.map((slot) => (slot ? Access.spaceGroup.of(slot.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const slot = yield* RepoMealPlan.findMealPlanSlot(db, actor.organizationId, input.id);
      if (!slot) {
        return yield* refuse('not-found', 'This meal plan slot does not exist.');
      }
      const removed = yield* RepoMealPlan.deleteMealPlanSlot(db, slot);
      return [RepoMealPlan.toDeleteChange(removed)];
    }),
});
