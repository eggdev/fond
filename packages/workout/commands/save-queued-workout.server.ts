import { serverChange } from '@repo/sync/commands/server-change.server';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import * as Contract from '@repo/workout/contract/workout';
import * as QueuedWorkoutRepo from '@repo/workout/repo/queued-workout';
import { Clock, Effect } from 'effect';

function isValidPlanJson(planJson: string): boolean {
  try {
    const parsed: unknown = JSON.parse(planJson);
    return typeof parsed === 'object' && parsed !== null && !globalThis.Array.isArray(parsed);
  } catch {
    return false;
  }
}

export const saveQueuedWorkoutServer = serverChange(Contract.saveQueuedWorkout, {
  group: (input) => Effect.succeed(EngineGroups.userGroup.of(input.userId)),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      if (input.durationMinutes <= 0 || !isValidPlanJson(input.planJson)) {
        return yield* refuse(
          'invalid-plan',
          'A queued workout requires a positive duration and a JSON session plan object.',
        );
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const saved = yield* QueuedWorkoutRepo.upsertQueuedWorkout(db, {
        id: input.id,
        organizationId: actor.organizationId,
        userId: input.userId,
        date: input.date,
        archetype: input.archetype,
        title: input.title.trim(),
        durationMinutes: input.durationMinutes,
        status: input.status,
        shortened: input.shortened,
        planJson: input.planJson,
        constraintsJson: input.constraintsJson,
        updatedAt: now,
      });
      return [QueuedWorkoutRepo.toChange(saved)];
    }),
});
