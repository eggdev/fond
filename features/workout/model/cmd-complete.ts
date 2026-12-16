import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import type { Layer } from 'effect';
import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class CompleteWorkoutCommand extends Command.Service<CompleteWorkoutCommand>()(
  'workout/CompleteWorkoutCommand',
  {
    args: {
      queuedWorkoutId: Schema.String,
      date: Schema.String,
      archetype: WorkoutTypes.WorkoutArchetypeSchema,
      title: Schema.String,
      durationMinutes: Schema.Int,
      shortened: Schema.Boolean,
      planJson: Schema.String,
      liveStateJson: Schema.optional(Schema.String),
    },
    success: Schema.Boolean,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<CompleteWorkoutCommand, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (args) =>
        Effect.gen(function* () {
          const snapshot = Queries.readPoolSnapshot(pool);
          const nowMs = yield* Clock.currentTimeMillis;
          const streakId = snapshot.streak?.id ?? `streak-${snapshot.userId}`;
          const isScheduledDay = Helpers.isScheduledDate(args.date, snapshot.streak);

          pool.run(Contract.completeWorkout, {
            queuedWorkoutId: args.queuedWorkoutId,
            sessionId: `session-${snapshot.userId}-${args.date}-${nowMs}`,
            streakId,
            userId: snapshot.userId,
            date: args.date,
            archetype: args.archetype,
            title: args.title,
            durationMinutes: Math.max(1, args.durationMinutes),
            shortened: args.shortened,
            planJson: args.planJson,
            exportedToHealth: false,
            isScheduledDay,
          });

          pool.run(Contract.syncLivePlayback, {
            id: snapshot.livePlayback?.id ?? `live-${snapshot.spaceId}`,
            spaceId: snapshot.spaceId,
            activeUserId: snapshot.userId,
            queuedWorkoutId: args.queuedWorkoutId,
            status: 'finished',
            stepIndex: 0,
            stateJson: args.liveStateJson ?? '{}',
            controllerDevice: 'web',
          });
          return true;
        }),
    ),
  );
}
