import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as AudioCoachBridge from '@repo/workout/ui/audio-coach-bridge';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import type { Layer } from 'effect';
import { Clock, Effect, Schema, Stream } from 'effect';
import { Command } from 'effect/ui';

export const LoadedContextResult = Schema.Struct({
  todayDate: Schema.String,
  shouldAutoQueue: Schema.Boolean,
  awaitingPlan: Schema.Boolean,
  voiceEnabled: Schema.optional(Schema.Boolean),
});

function loadHousehold(pool: Client.SyncClient) {
  return Effect.gen(function* () {
    // Equipment and playback share a single lazy space group.
    const { spaceId } = Queries.readPoolSnapshot(pool);
    yield* Client.loadGroup(Contract.householdEquipmentOf, spaceId);
    const snapshot = Queries.readPoolSnapshot(pool);
    // The actor can arrive before the last page of memberships.
    if (snapshot.spaceId !== spaceId) {
      yield* Client.loadGroup(Contract.householdEquipmentOf, snapshot.spaceId);
      return Queries.readPoolSnapshot(pool);
    }
    return snapshot;
  }).pipe(Effect.provideService(Client.ClientSync, pool));
}

export class LoadWorkoutContextCommand extends Command.Service<LoadWorkoutContextCommand>()(
  'workout/LoadWorkoutContextCommand',
  {
    args: { overrideDate: Schema.optional(Schema.String) },
    success: LoadedContextResult,
    mode: 'queue',
    stream: true,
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
        Stream.unwrap(
          Effect.gen(function* () {
            const todayDate =
              overrideDate ?? Helpers.dateKeyFromMillis(yield* Clock.currentTimeMillis);
            // Pull sends the actor and their user group automatically. Never request
            // the offline placeholder's group or generate a plan under that identity.
            const ready = Client.watchSnapshot(pool.actorKey, pool.onChange).pipe(
              Stream.filter((actor) => actor.length > 0),
              Stream.take(1),
              Stream.mapEffect((actor) =>
                loadHousehold(pool).pipe(
                  Effect.map(
                    ({ queuedWorkouts }) =>
                      api.available &&
                      actor === pool.actorKey() &&
                      !queuedWorkouts.some((item) => item.date === todayDate),
                  ),
                ),
              ),
              Stream.map((shouldAutoQueue) => ({
                todayDate,
                shouldAutoQueue,
                awaitingPlan: false,
              })),
            );
            const voiceEnabled = AudioCoachBridge.readVoiceCoachEnabled();
            // Expose the date and cached workouts immediately. A missing plan isn't
            // a rest day while the first pull is still loading. Keep listening if offline.
            const initial = {
              todayDate,
              shouldAutoQueue: false,
              awaitingPlan: api.available,
              voiceEnabled,
            };
            const offline = Stream.fromEffect(
              Effect.succeed({ ...initial, awaitingPlan: false }).pipe(Effect.delay('3 seconds')),
            );
            return Stream.concat(
              Stream.make(initial),
              Stream.merge(ready, offline, { haltStrategy: 'left' }),
            );
          }),
        );
    }),
  );
}
