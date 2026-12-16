import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import type { Layer } from 'effect';
import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export const LoadedContextResult = Schema.Struct({
  todayDate: Schema.String,
  shouldAutoQueue: Schema.Boolean,
});

export class LoadWorkoutContextCommand extends Command.Service<LoadWorkoutContextCommand>()(
  'workout/LoadWorkoutContextCommand',
  {
    args: { overrideDate: Schema.optional(Schema.String) },
    success: LoadedContextResult,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<
    LoadWorkoutContextCommand,
    never,
    ClientSync | WorkoutApi.WorkoutApi
  > = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* Client.ClientSync;
      const api = yield* WorkoutApi.WorkoutApi;
      return ({ overrideDate }) =>
        Effect.gen(function* () {
          const nowMs = yield* Clock.currentTimeMillis;
          const todayDate = overrideDate ?? Helpers.dateKeyFromMillis(nowMs);
          const initial = Queries.readPoolSnapshot(pool);
          yield* Effect.all(
            [
              Client.loadGroup(Contract.queuedWorkoutsOf, initial.userId),
              Client.loadGroup(Contract.workoutSessionsOf, initial.userId),
              Client.loadGroup(Contract.streakLedgerOf, initial.userId),
              Client.loadGroup(Contract.householdEquipmentOf, initial.spaceId),
              Client.loadGroup(Contract.livePlaybackOf, initial.spaceId),
            ],
            { concurrency: 'unbounded' },
          ).pipe(Effect.provideService(Client.ClientSync, pool));

          const after = Queries.readPoolSnapshot(pool);
          const hasToday = after.queuedWorkouts.some((item) => item.date === todayDate);
          return {
            todayDate,
            shouldAutoQueue: !hasToday && api.available,
          };
        });
    }),
  );
}
