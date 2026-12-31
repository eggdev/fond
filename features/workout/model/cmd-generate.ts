import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import type { RideClassStyle, SessionPlan, WorkoutArchetype } from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import * as AthVitalsStorage from '@repo/workout/ui/ath-vitals-storage';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as HealthWorkouts from '@repo/workout/ui/health-workouts';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import type { Layer } from 'effect';
import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

type ChronologicalRecentSession = {
  readonly date: string;
  readonly completedAt: string;
  readonly archetype: WorkoutArchetype;
  readonly durationMinutes: number;
  readonly targetZone?: 1 | 2 | 3 | 4 | 5;
  readonly rideStyle?: RideClassStyle;
  readonly exerciseIds?: ReadonlyArray<string>;
};

function extractPlanMetadata(plan: SessionPlan | null): {
  readonly targetZone?: 1 | 2 | 3 | 4 | 5;
  readonly rideStyle?: RideClassStyle;
  readonly exerciseIds: ReadonlyArray<string>;
} {
  if (plan === null) {
    return { exerciseIds: [] };
  }
  const exerciseIds = new Set<string>();
  let rideStyle: RideClassStyle | undefined;
  for (const block of plan.blocks) {
    if (block.kind === 'ride') {
      rideStyle ??= block.rideStyle;
      exerciseIds.add(block.exerciseId);
    } else {
      for (const item of block.items) {
        exerciseIds.add(item.exerciseId);
      }
    }
  }
  return {
    ...(plan.hrPrescription?.targetZone === undefined
      ? {}
      : { targetZone: plan.hrPrescription.targetZone }),
    ...(rideStyle === undefined ? {} : { rideStyle }),
    exerciseIds: [...exerciseIds],
  };
}

/**
 * Converts descending pool history into chronological (oldest -> newest)
 * summaries so the scheduler always sees yesterday's session as `.at(-1)`.
 */
export function buildRecentSessionHistory(
  snapshot: Pick<Queries.WorkoutSyncSnapshot, 'sessions' | 'queuedWorkouts'>,
): {
  readonly recentSessions: ReadonlyArray<ChronologicalRecentSession>;
  readonly recentArchetypes: ReadonlyArray<WorkoutArchetype>;
  readonly recentExerciseIds: ReadonlyArray<string>;
} {
  const entries: {
    readonly date: string;
    readonly completedAt: string;
    readonly archetype: WorkoutArchetype;
    readonly durationMinutes: number;
    readonly planJson: string;
  }[] = snapshot.sessions.slice(0, 10).map((session) => ({
    date: session.date,
    completedAt: session.completedAt,
    archetype: session.archetype,
    durationMinutes: session.durationMinutes,
    planJson: session.planJson,
  }));

  const coveredDates = new Set(entries.map((entry) => `${entry.date}:${entry.archetype}`));
  for (const queued of snapshot.queuedWorkouts) {
    if (queued.status !== 'completed') {
      continue;
    }
    if (coveredDates.has(`${queued.date}:${queued.archetype}`)) {
      continue;
    }
    entries.push({
      date: queued.date,
      completedAt: queued.updatedAt || `${queued.date}T23:59:59.000Z`,
      archetype: queued.archetype,
      durationMinutes: queued.durationMinutes,
      planJson: queued.planJson,
    });
  }

  const chronological = entries
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.completedAt.localeCompare(b.completedAt))
    .slice(-10);

  const recentSessions: ChronologicalRecentSession[] = chronological.map((entry, idx) => {
    const envelope = Helpers.decodePlanEnvelope(entry.planJson);
    const meta = extractPlanMetadata(envelope?.plan ?? null);
    const includeExercises = idx >= chronological.length - 3 && meta.exerciseIds.length > 0;
    return {
      date: entry.date,
      completedAt: entry.completedAt,
      archetype: entry.archetype,
      durationMinutes: entry.durationMinutes,
      ...(meta.targetZone === undefined ? {} : { targetZone: meta.targetZone }),
      ...(meta.rideStyle === undefined ? {} : { rideStyle: meta.rideStyle }),
      ...(includeExercises ? { exerciseIds: meta.exerciseIds } : {}),
    };
  });

  const recentExerciseIds = [
    ...new Set(recentSessions.flatMap((session) => session.exerciseIds ?? [])),
  ];
  const recentArchetypes = recentSessions.slice(-7).map((session) => session.archetype);
  return { recentSessions, recentArchetypes, recentExerciseIds };
}

export const WorkoutMutationResult = Schema.Struct({
  ok: Schema.Boolean,
  message: Schema.NullOr(Schema.String),
  swaps: Schema.Array(Queries.SwapSummarySchema),
  adjustedWorkoutId: Schema.optional(Schema.String),
  updatedSteps: Schema.optional(Schema.Array(WorkoutTypes.PlaybackStepSchema)),
});
export type WorkoutMutationResultType = typeof WorkoutMutationResult.Type;

async function readMergedHealthDays(): Promise<ReadonlyArray<HealthBridge.HealthDaySummary>> {
  const healthStatus = await HealthBridge.readHealthStatusAsync();
  const hkDays =
    healthStatus.available && (healthStatus.authorized || healthStatus.requested === true)
      ? await HealthBridge.readHealthDailyWindow(14)
      : [];
  return AthVitalsStorage.mergeHealthAndAthDays(hkDays, AthVitalsStorage.readImportedAthVitals());
}

export function buildGenerateRequest(
  snapshot: Queries.WorkoutSyncSnapshot,
  mergedHealthDays: ReadonlyArray<HealthBridge.HealthDaySummary>,
  args: {
    readonly date: string;
    readonly archetype?: WorkoutArchetype | undefined;
    readonly rideStyle?: RideClassStyle | undefined;
    readonly constraintText?: string | undefined;
  },
  seed?: number,
): WorkoutApi.WorkoutGenerateRequest {
  const householdEquipment = Helpers.equipmentFromRecords(snapshot.equipment);
  const fondHistory = buildRecentSessionHistory(snapshot);
  const goals = HealthBridge.readSavedPersonalGoals();
  const recentVitals = HealthWorkouts.toRecentVitalDays(mergedHealthDays);
  const recentSessions = HealthWorkouts.mergeFondAndHealthSessions(
    fondHistory.recentSessions,
    mergedHealthDays,
  );
  const recentArchetypes = recentSessions.slice(-7).map((session) => session.archetype);
  const scheduledWeekdays = snapshot.streak
    ? [...Helpers.parseScheduledWeekdays(snapshot.streak.scheduledWeekdaysJson)]
    : undefined;
  return {
    date: args.date,
    householdEquipment,
    recentArchetypes,
    recentSessions,
    ...(fondHistory.recentExerciseIds.length > 0
      ? { recentExerciseIds: fondHistory.recentExerciseIds }
      : {}),
    heartRateProfile: {
      ageYears: goals.ageYears,
      restingHrBpm: goals.manualRestingHrBpm,
      maxHrBpm: goals.manualMaxHrBpm,
      splitModel: goals.hrSplitModel,
      autoAdapt: goals.hrAutoAdapt,
      ...(scheduledWeekdays === undefined ? {} : { scheduledWeekdays }),
    },
    ...(recentVitals.length > 0 ? { recentVitals } : {}),
    minutes: goals.targetSessionMinutes,
    ...(args.archetype === undefined ? {} : { archetype: args.archetype }),
    ...(args.rideStyle === undefined ? {} : { rideStyle: args.rideStyle }),
    ...(args.constraintText === undefined ? {} : { constraintText: args.constraintText }),
    ...(seed === undefined ? {} : { seed }),
  };
}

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
          const nowMs = yield* Clock.currentTimeMillis;
          const seed = args.seedOffset
            ? Math.max(1, (nowMs % 100_000) + args.seedOffset)
            : undefined;
          const mergedHealthDays = yield* Effect.promise(() => readMergedHealthDays());
          const response = yield* api.generate(
            buildGenerateRequest(snapshot, mergedHealthDays, args, seed),
          );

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
