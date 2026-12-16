import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerArchetypes from '@repo/workout/service/planner-archetypes';
import type { AnchorPicker, ArchetypeContext } from '@repo/workout/service/planner-archetypes';
import * as PlannerBlocks from '@repo/workout/service/planner-blocks';
import type { SessionConstraints } from '@repo/workout/service/planner-blocks';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import * as PlannerValidate from '@repo/workout/service/planner-validate';
import type { PlanningError } from '@repo/workout/types/planning-error';
import { ValidationError } from '@repo/workout/types/validation-error';
import type {
  HouseholdEquipment,
  ImpactLevel,
  IntensityLevel,
  RideClassStyle,
  SessionPlan,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import { Effect, Match } from 'effect';

export type GenerateSessionOptions = {
  readonly archetype?: WorkoutArchetype;
  readonly targetMinutes?: number;
  readonly recentArchetypes?: ReadonlyArray<WorkoutArchetype>;
  readonly preferredArchetypes?: ReadonlyArray<WorkoutArchetype>;
  readonly recentExerciseIds?: ReadonlyArray<string>;
  readonly seed?: number;
  readonly rideStyle?: RideClassStyle;
  readonly avoidAreas?: ReadonlyArray<string>;
  readonly maxImpact?: ImpactLevel;
  readonly maxIntensity?: IntensityLevel;
};

function makeAnchorPicker(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  usedIds: Set<string>,
  recentExcluded: Set<string>,
  seed: number,
  constraints: SessionConstraints,
): AnchorPicker {
  return (fit, region, patterns, fallbackPatterns, salt) => {
    const tryQuery = (pats: ReadonlyArray<string>, excludeRecent: boolean, animated: boolean) => {
      const exclude = new Set<string>(usedIds);
      if (excludeRecent) {
        for (const id of recentExcluded) {
          exclude.add(id);
        }
      }
      const pool = LibraryFilter.filterAvailableExercises(library, equipment, {
        fits: fit,
        region,
        patterns: pats,
        excludeIds: exclude,
        animatedOnly: animated,
        ...constraints,
      });
      return PlannerTiming.pickFromTopWindow(pool, seed + salt, 8)[0];
    };

    return (
      tryQuery(patterns, true, true) ??
      tryQuery(patterns, false, true) ??
      tryQuery(fallbackPatterns, true, true) ??
      tryQuery(fallbackPatterns, false, true) ??
      tryQuery(fallbackPatterns, false, false)
    );
  };
}

export function generateCohesiveSession(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  options: GenerateSessionOptions = {},
): Effect.Effect<SessionPlan, PlanningError | ValidationError> {
  return Effect.gen(function* () {
    const archetype =
      options.archetype ??
      PlannerTiming.chooseNextArchetype(
        options.recentArchetypes ?? [],
        options.preferredArchetypes,
      );
    const targetMinutes = PlannerTiming.clampNumber(
      Math.round(options.targetMinutes ?? 30),
      12,
      75,
    );
    const targetSeconds = targetMinutes * 60;
    const seed = options.seed ?? 1;
    const usedIds = new Set<string>();
    const recentExcluded = PlannerBlocks.expandRecentExclusions(
      options.recentExerciseIds ?? [],
      library,
    );
    const constraints: SessionConstraints = {
      ...(options.avoidAreas === undefined ? {} : { avoidAreas: options.avoidAreas }),
      ...(options.maxImpact === undefined ? {} : { maxImpact: options.maxImpact }),
      ...(options.maxIntensity === undefined ? {} : { maxIntensity: options.maxIntensity }),
    };

    const ctx: ArchetypeContext = {
      library,
      equipment,
      usedIds,
      recentExcluded,
      seed,
      targetMinutes,
      targetSeconds,
      constraints,
      pickAnchor: makeAnchorPicker(library, equipment, usedIds, recentExcluded, seed, constraints),
      rng: PlannerTiming.createSeededRng(seed),
      ...(options.rideStyle === undefined ? {} : { rideStyle: options.rideStyle }),
    };

    const built = yield* Match.value(archetype).pipe(
      Match.when('peloton_ride', () => PlannerArchetypes.buildPelotonArchetype(ctx)),
      Match.when('flow_mobility', () => PlannerArchetypes.buildFlowArchetype(ctx)),
      Match.when('lower_strength', () => PlannerArchetypes.buildLowerStrengthArchetype(ctx)),
      Match.when('upper_push_pull', () => PlannerArchetypes.buildUpperPushPullArchetype(ctx)),
      Match.when('posterior_conditioning', () => PlannerArchetypes.buildPosteriorArchetype(ctx)),
      Match.exhaustive,
    );

    const estimatedSeconds = PlannerTiming.estimateSessionSeconds(built.blocks, library, equipment);
    const requestedPlan: SessionPlan = {
      id: `session-${archetype}-s${seed}-${targetMinutes}m`,
      title: built.title,
      archetype,
      targetMinutes,
      estimatedSeconds,
      focusAreas: built.focusAreas,
      blocks: built.blocks,
    };

    const report = PlannerValidate.validateSessionPlan(requestedPlan, library, equipment);
    if (!report.valid) {
      return yield* Effect.fail(
        new ValidationError({
          issues: report.errors,
          message: `Generated session for '${archetype}' failed validation: ${report.errors.join('; ')}`,
        }),
      );
    }

    return requestedPlan;
  });
}
