import type { HeartRateProfileInput, RecentVitalDay } from '@repo/workout/types/heart-rate';
import type { BasePoses, MotionFile } from '@repo/workout/types/mannequin-core';
import type {
  HouseholdEquipment,
  PlaybackStep,
  RideClassStyle,
  SessionPlan,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import { Context, Effect, Layer } from 'effect';

export type WorkoutSwapSummary = {
  readonly originalExerciseId: string;
  readonly replacementExerciseId: string | null;
  readonly reason: string;
};

export type WorkoutGenerateRequest = {
  readonly date: string;
  readonly householdEquipment: HouseholdEquipment;
  readonly recentExerciseIds?: ReadonlyArray<string>;
  readonly recentArchetypes?: ReadonlyArray<WorkoutArchetype>;
  readonly recentSessions?: ReadonlyArray<unknown>;
  readonly archetype?: WorkoutArchetype;
  readonly rideStyle?: RideClassStyle;
  readonly minutes?: number;
  readonly constraintText?: string;
  readonly heartRateProfile?: HeartRateProfileInput;
  readonly recentVitals?: ReadonlyArray<RecentVitalDay>;
  readonly seed?: number;
};

export type WorkoutGenerateResponse =
  | {
      readonly ok: true;
      readonly plan: SessionPlan;
      readonly steps: ReadonlyArray<PlaybackStep>;
      readonly swaps: ReadonlyArray<WorkoutSwapSummary>;
      readonly warnings: ReadonlyArray<string>;
    }
  | { readonly ok: false; readonly message: string };

export type WorkoutAdjustRequest = {
  readonly plan: SessionPlan;
  readonly householdEquipment: HouseholdEquipment;
  readonly constraintText: string;
};

/**
 * Client-side HTTP boundary for Fond's workout generator, live constraint
 * swapper, and 3D motion clip assets. Platform apps provide `WorkoutApiWeb`
 * from `@repo/workout/runtime/workout-api`; tests provide `WorkoutApiNoop`.
 */
export class WorkoutApi extends Context.Service<
  WorkoutApi,
  {
    readonly available: boolean;
    readonly generate: (input: WorkoutGenerateRequest) => Effect.Effect<WorkoutGenerateResponse>;
    readonly adjust: (input: WorkoutAdjustRequest) => Effect.Effect<WorkoutGenerateResponse>;
    readonly getBasePoses: () => Effect.Effect<BasePoses | null>;
    readonly getMotion: (motionId: string) => Effect.Effect<MotionFile | null>;
  }
>()('workout/WorkoutApi') {}

/** No-op client used by tests or shells without an HTTP API transport. */
export const WorkoutApiNoop = Layer.succeed(WorkoutApi)({
  available: false,
  generate: () =>
    Effect.succeed({
      ok: false,
      message: 'Connect to Fond to generate a workout, then retry.',
    }),
  adjust: () =>
    Effect.succeed({
      ok: false,
      message: 'Connect to Fond to adjust your workout, then retry.',
    }),
  getBasePoses: () => Effect.succeed(null),
  getMotion: () => Effect.succeed(null),
});
