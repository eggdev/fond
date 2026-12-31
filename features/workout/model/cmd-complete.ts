import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import type { Layer } from 'effect';
import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

function estimateWorkoutActiveKcal(
  archetype: WorkoutTypes.WorkoutArchetype,
  durationMinutes: number,
): number {
  if (archetype === 'peloton_ride') {
    return Math.round(durationMinutes * 9);
  }
  if (archetype === 'flow_mobility') {
    return Math.round(durationMinutes * 3.5);
  }
  if (archetype === 'pilates_core') {
    return Math.round(durationMinutes * 5);
  }
  return Math.round(durationMinutes * 6);
}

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
      recordedActiveKcal: Schema.optional(Schema.Int),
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
          const durationMinutes = Math.max(1, args.durationMinutes);
          const goals = HealthBridge.readSavedPersonalGoals();
          const healthStatus = yield* Effect.promise(() => HealthBridge.readHealthStatusAsync());
          const canExportWorkout = healthStatus.canWriteWorkouts ?? healthStatus.authorized;
          const estimatedActiveKcal =
            args.recordedActiveKcal !== undefined && args.recordedActiveKcal > 0
              ? args.recordedActiveKcal
              : estimateWorkoutActiveKcal(args.archetype, durationMinutes);
          const exportedToHealth =
            goals.autoExportWorkouts && canExportWorkout
              ? yield* Effect.promise(() =>
                  HealthBridge.writeHealthWorkoutSession({
                    title: args.title,
                    archetype: args.archetype,
                    durationMinutes,
                    activeKcal: estimatedActiveKcal,
                    completedAtIso: new Date(nowMs).toISOString(),
                  }),
                )
              : false;

          pool.run(Contract.completeWorkout, {
            queuedWorkoutId: args.queuedWorkoutId,
            sessionId: `session-${snapshot.userId}-${args.date}-${nowMs}`,
            streakId,
            userId: snapshot.userId,
            date: args.date,
            archetype: args.archetype,
            title: args.title,
            durationMinutes,
            shortened: args.shortened,
            planJson: args.planJson,
            exportedToHealth,
            isScheduledDay,
          });

          const finishedStateJson = CmdSyncLive.stampLiveStateJson(
            args.liveStateJson ?? '{}',
            nowMs,
            CmdSyncLive.currentSyncClientId(),
          );
          pool.run(Contract.syncLivePlayback, {
            id: snapshot.livePlayback?.id ?? `live-${snapshot.spaceId}`,
            spaceId: snapshot.spaceId,
            activeUserId: snapshot.userId,
            queuedWorkoutId: args.queuedWorkoutId,
            status: 'finished',
            stepIndex: 0,
            stateJson: finishedStateJson,
            controllerDevice: CmdSyncLive.resolveControllerDevice(),
          });
          return true;
        }),
    ),
  );
}
