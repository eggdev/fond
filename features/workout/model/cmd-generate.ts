import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import type { Layer } from 'effect';
import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export const WorkoutMutationResult = Schema.Struct({
  ok: Schema.Boolean,
  message: Schema.NullOr(Schema.String),
  swaps: Schema.Array(Queries.SwapSummarySchema),
  adjustedWorkoutId: Schema.optional(Schema.String),
  updatedSteps: Schema.optional(Schema.Array(WorkoutTypes.PlaybackStepSchema)),
});
export type WorkoutMutationResultType = typeof WorkoutMutationResult.Type;

export class GenerateWorkoutCommand extends Command.Service<GenerateWorkoutCommand>()(
  'workout/GenerateWorkoutCommand',
  {
    args: {
      date: Schema.String,
      archetype: Schema.optional(WorkoutTypes.WorkoutArchetypeSchema),
      rideStyle: Schema.optional(WorkoutTypes.RideClassStyleSchema),
      constraintText: Schema.optional(Schema.String),
      seedOffset: Schema.optional(Schema.Number),
    },
    success: WorkoutMutationResult,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<
    GenerateWorkoutCommand,
    never,
    ClientSync | WorkoutApi.WorkoutApi
  > = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* Client.ClientSync;
      const api = yield* WorkoutApi.WorkoutApi;
      return (args) =>
        Effect.gen(function* () {
          if (!pool.actorKey()) {
            return {
              ok: false,
              message: 'Your profile is offline. Reconnect and try again to build a workout.',
              swaps: [],
            };
          }
          const snapshot = Queries.readPoolSnapshot(pool);
          const householdEquipment = Helpers.equipmentFromRecords(snapshot.equipment);
          const recentSessions = snapshot.sessions.slice(0, 7).map((session) => ({
            archetype: session.archetype,
            durationMinutes: session.durationMinutes,
          }));
          const recentArchetypes = snapshot.sessions
            .slice(0, 5)
            .map((session) => session.archetype);
          const nowMs = yield* Clock.currentTimeMillis;
          const seed = args.seedOffset
            ? Math.max(1, (nowMs % 100_000) + args.seedOffset)
            : undefined;

          const goals = HealthBridge.readSavedPersonalGoals();
          const healthStatus = yield* Effect.promise(() => HealthBridge.readHealthStatusAsync());
          const healthDays =
            healthStatus.available && (healthStatus.authorized || healthStatus.requested === true)
              ? yield* Effect.promise(() => HealthBridge.readHealthDailyWindow(8))
              : [];
          const recentVitals = healthDays.map((day) => ({
            date: day.date,
            ...(day.restingHrBpm === undefined ? {} : { restingHrBpm: day.restingHrBpm }),
            ...(day.hrvMs === undefined ? {} : { hrvMs: day.hrvMs }),
            ...(day.sleepHours === undefined ? {} : { sleepHours: day.sleepHours }),
            ...(day.peakHrBpm === undefined ? {} : { peakHrBpm: day.peakHrBpm }),
          }));
          const heartRateProfile = {
            ageYears: goals.ageYears,
            restingHrBpm: goals.manualRestingHrBpm,
            maxHrBpm: goals.manualMaxHrBpm,
            splitModel: goals.hrSplitModel,
            autoAdapt: goals.hrAutoAdapt,
          };

          const response = yield* api.generate({
            date: args.date,
            householdEquipment,
            recentArchetypes,
            recentSessions,
            heartRateProfile,
            ...(recentVitals.length > 0 ? { recentVitals } : {}),
            minutes: goals.targetSessionMinutes,
            ...(args.archetype === undefined ? {} : { archetype: args.archetype }),
            ...(args.rideStyle === undefined ? {} : { rideStyle: args.rideStyle }),
            ...(args.constraintText === undefined ? {} : { constraintText: args.constraintText }),
            ...(seed === undefined ? {} : { seed }),
          });

          if (!response.ok) {
            return { ok: false, message: response.message, swaps: [] };
          }

          const { plan, steps } = response;
          const durationMinutes = Math.max(
            5,
            Math.round(plan.estimatedSeconds / 60) || Math.round(plan.targetMinutes),
          );
          const existing = snapshot.queuedWorkouts.find((item) => item.date === args.date);
          const id = existing?.id ?? `queued-${snapshot.userId}-${args.date}`;

          // Another device can start this workout while generation is in flight.
          const live = Queries.readPoolSnapshot(pool).livePlayback;
          if (live?.queuedWorkoutId === id && live.status !== 'finished') {
            return {
              ok: false,
              message: 'This workout is live. Join it from Today before changing the plan.',
              swaps: [],
            };
          }

          pool.run(Contract.saveQueuedWorkout, {
            id,
            userId: snapshot.userId,
            date: args.date,
            archetype: plan.archetype,
            title: plan.title,
            durationMinutes,
            status: 'queued',
            shortened: false,
            planJson: Helpers.encodePlanEnvelope(plan, steps),
            constraintsJson: args.constraintText ? JSON.stringify([args.constraintText]) : '[]',
          });

          return {
            ok: true,
            message: `Queued ${plan.title} (${durationMinutes} min).`,
            swaps: [...response.swaps],
          };
        });
    }),
  );
}
