import * as Crud from '@repo/fond/contract/crud';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as RepoVitals from '@repo/fond/repo/personal-vitals';
import * as RepoWorkouts from '@repo/fond/repo/personal-workouts';
import { serverChange } from '@repo/sync/commands/server-change.server';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import { Clock, Effect } from 'effect';

/** Persists private daily vitals scoped strictly to the actor's user group. */
export const savePersonalVitalsServer = serverChange(PersonalContract.savePersonalVitals, {
  group: (_input, { actor }) => Effect.succeed(EngineGroups.userGroup.of(actor.userId)),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoVitals.findPersonalVitals(
        db,
        actor.organizationId,
        actor.userId,
        input.id,
      );
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.savedPersonalVitals(
        existing ? RepoVitals.toRecord(existing) : undefined,
        {
          ...input,
          userId: actor.userId,
          at: now.toISOString(),
        },
      );
      const stored = yield* RepoVitals.upsertPersonalVitals(
        db,
        RepoVitals.toRow(record, actor.organizationId),
      );
      return [RepoVitals.toChange(stored)];
    }),
});

/** Persists a private completed workout session scoped strictly to the actor's user group. */
export const logPersonalWorkoutServer = serverChange(PersonalContract.logPersonalWorkout, {
  group: (_input, { actor }) => Effect.succeed(EngineGroups.userGroup.of(actor.userId)),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoWorkouts.findPersonalWorkout(
        db,
        actor.organizationId,
        actor.userId,
        input.id,
      );
      if (existing) {
        return [RepoWorkouts.toChange(existing)];
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.createdPersonalWorkout(undefined, {
        ...input,
        userId: actor.userId,
        at: now.toISOString(),
      });
      const stored = yield* RepoWorkouts.insertPersonalWorkout(
        db,
        RepoWorkouts.toRow(record, actor.organizationId),
      );
      return [RepoWorkouts.toChange(stored)];
    }),
});
