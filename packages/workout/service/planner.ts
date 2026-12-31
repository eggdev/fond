import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerArchetypes from '@repo/workout/service/planner-archetypes';
import type { AnchorPicker, ArchetypeContext } from '@repo/workout/service/planner-archetypes';
import * as PlannerBlocks from '@repo/workout/service/planner-blocks';
import type { SessionConstraints } from '@repo/workout/service/planner-blocks';
import * as PlannerPilates from '@repo/workout/service/planner-pilates';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import * as PlannerValidate from '@repo/workout/service/planner-validate';
import type {
  HeartRateProfileInput,
  RecentVitalDay,
  SessionHeartRatePrescription,
} from '@repo/workout/types/heart-rate';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as HeartRateScheduler from '@repo/workout/types/heart-rate-scheduler';
import type { HeartRateSessionRecommendation } from '@repo/workout/types/heart-rate-scheduler';
import type { PlanningError } from '@repo/workout/types/planning-error';
import * as RecentLoad from '@repo/workout/types/recent-load';
import type { RecentSessionSummary } from '@repo/workout/types/recent-load';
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
  readonly targetDate?: string;
  readonly archetype?: WorkoutArchetype;
  readonly targetMinutes?: number;
  readonly recentArchetypes?: ReadonlyArray<WorkoutArchetype>;
  readonly recentSessionSummaries?: ReadonlyArray<RecentSessionSummary>;
  readonly preferredArchetypes?: ReadonlyArray<WorkoutArchetype>;
  readonly recentExerciseIds?: ReadonlyArray<string>;
  readonly seed?: number;
  readonly rideStyle?: RideClassStyle;
  readonly avoidAreas?: ReadonlyArray<string>;
  readonly maxImpact?: ImpactLevel;
  readonly maxIntensity?: IntensityLevel;
  readonly heartRateProfile?: HeartRateProfileInput;
  readonly recentVitals?: ReadonlyArray<RecentVitalDay>;
};

function hasStationaryBike(library: SanitizedLibrary, equipment: HouseholdEquipment): boolean {
  const bikeEx = library.byId.get('bike-erg') ?? library.byId.get('bike');
  return (
    bikeEx !== undefined &&
    LibraryFilter.matchEquipmentOption(bikeEx, equipment, library.countsAs) !== undefined
  );
}

function hasPilatesBoard(library: SanitizedLibrary, equipment: HouseholdEquipment): boolean {
  return LibraryFilter.effectiveEquipmentCount('pilates_board', equipment, library.countsAs) >= 1;
}

function defaultZoneForSession(
  archetype: WorkoutArchetype,
  rideStyle: RideClassStyle | undefined,
): 1 | 2 | 4 {
  if (archetype === 'flow_mobility' || rideStyle === 'recovery') {
    return 1;
  }
  if (
    archetype === 'posterior_conditioning' ||
    rideStyle === 'vo2_4x4' ||
    rideStyle === 'intervals' ||
    rideStyle === 'hills_and_sprints'
  ) {
    return 4;
  }
  return 2;
}

function prescriptionForOverride(
  archetype: WorkoutArchetype,
  rideStyle: RideClassStyle | undefined,
  rec: HeartRateSessionRecommendation,
  zones: ReadonlyArray<ReturnType<typeof HeartRate.computeKarvonenZones>[number]>,
): SessionHeartRatePrescription {
  if (archetype === rec.archetype && (rideStyle === undefined || rideStyle === rec.rideStyle)) {
    return rec.prescription;
  }
  const zone = defaultZoneForSession(archetype, rideStyle);
  const band = HeartRate.getZoneBand(zones, zone);
  const z2 = HeartRate.getZoneBand(zones, 2);
  return {
    targetZone: zone,
    zoneName: band.name,
    minBpm: band.minBpm,
    maxBpm: band.maxBpm,
    readiness: rec.readiness.level,
    rationale: `${band.shortLabel} (${band.minBpm}-${band.maxBpm} bpm) — ${band.purpose}`,
    ...(archetype === 'lower_strength' ||
    archetype === 'upper_push_pull' ||
    archetype === 'pilates_core'
      ? { recoveryRestCeilingBpm: z2.maxBpm }
      : {}),
  };
}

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

function resolveSessionArchetype(
  options: GenerateSessionOptions,
  hasHrInputs: boolean,
  hrArchetype: WorkoutArchetype,
  hasBoard: boolean,
  normalizedArchetypes: ReadonlyArray<WorkoutArchetype>,
): WorkoutArchetype {
  if (options.archetype !== undefined) {
    return options.archetype;
  }
  if (hasHrInputs) {
    return hrArchetype;
  }
  const rotationFallback =
    options.preferredArchetypes ??
    (hasBoard
      ? PlannerTiming.DEFAULT_ARCHETYPE_ROTATION
      : PlannerTiming.DEFAULT_ARCHETYPE_ROTATION.filter((item) => item !== 'pilates_core'));
  return PlannerTiming.chooseNextArchetype(normalizedArchetypes, rotationFallback);
}

function resolveNormalizedHistory(options: GenerateSessionOptions) {
  const rawSummaries: ReadonlyArray<RecentSessionSummary> =
    options.recentSessionSummaries !== undefined && options.recentSessionSummaries.length > 0
      ? options.recentSessionSummaries
      : (options.recentArchetypes ?? []).map((archetype) => ({ archetype }));
  const recentSummaries = RecentLoad.normalizeRecentSessions(rawSummaries);
  const normalizedArchetypes =
    recentSummaries.length > 0
      ? recentSummaries.map((session) => session.archetype)
      : (options.recentArchetypes ?? []);
  return { recentSummaries, normalizedArchetypes };
}

function resolveHrPlanInputs(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  options: GenerateSessionOptions,
) {
  const hasHrInputs =
    options.heartRateProfile !== undefined ||
    (options.recentVitals !== undefined && options.recentVitals.length > 0);
  const hrProfile = HeartRate.resolveHeartRateProfile(
    options.heartRateProfile,
    options.recentVitals,
  );
  const hrZones = HeartRate.computeKarvonenZones(hrProfile);
  const { recentSummaries, normalizedArchetypes } = resolveNormalizedHistory(options);
  const hasBoard = hasPilatesBoard(library, equipment);
  const hrRec = HeartRateScheduler.recommendHeartRateSession({
    profile: hrProfile,
    ...(options.targetDate === undefined ? {} : { targetDate: options.targetDate }),
    ...(options.heartRateProfile?.scheduledWeekdays === undefined
      ? {}
      : { scheduledWeekdays: options.heartRateProfile.scheduledWeekdays }),
    ...(options.recentVitals === undefined ? {} : { vitals: options.recentVitals }),
    recentSessions: recentSummaries,
    hasBike: hasStationaryBike(library, equipment),
    hasPilatesBoard: hasBoard,
  });
  const archetype = resolveSessionArchetype(
    options,
    hasHrInputs,
    hrRec.archetype,
    hasBoard,
    normalizedArchetypes,
  );
  const rideStyle =
    options.rideStyle ??
    (hasHrInputs && archetype === 'peloton_ride' ? hrRec.rideStyle : undefined);
  const applyHrCaps = hasHrInputs && options.archetype === undefined;
  const maxImpact = options.maxImpact ?? (applyHrCaps ? hrRec.maxImpact : undefined);
  const maxIntensity = options.maxIntensity ?? (applyHrCaps ? hrRec.maxIntensity : undefined);
  return {
    hrZones,
    hrRec,
    archetype,
    rideStyle,
    constraints: {
      ...(options.avoidAreas === undefined ? {} : { avoidAreas: options.avoidAreas }),
      ...(maxImpact === undefined ? {} : { maxImpact }),
      ...(maxIntensity === undefined ? {} : { maxIntensity }),
    } satisfies SessionConstraints,
  };
}

export function generateCohesiveSession(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  options: GenerateSessionOptions = {},
): Effect.Effect<SessionPlan, PlanningError | ValidationError> {
  return Effect.gen(function* () {
    const resolved = resolveHrPlanInputs(library, equipment, options);
    const { hrZones, hrRec, archetype, rideStyle: effectiveRideStyle, constraints } = resolved;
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
      hrZones,
      ...(effectiveRideStyle === undefined ? {} : { rideStyle: effectiveRideStyle }),
    };

    const built = yield* Match.value(archetype).pipe(
      Match.when('peloton_ride', () => PlannerArchetypes.buildPelotonArchetype(ctx)),
      Match.when('flow_mobility', () => PlannerArchetypes.buildFlowArchetype(ctx)),
      Match.when('lower_strength', () => PlannerArchetypes.buildLowerStrengthArchetype(ctx)),
      Match.when('upper_push_pull', () => PlannerArchetypes.buildUpperPushPullArchetype(ctx)),
      Match.when('posterior_conditioning', () => PlannerArchetypes.buildPosteriorArchetype(ctx)),
      Match.when('pilates_core', () => PlannerPilates.buildPilatesCoreArchetype(ctx)),
      Match.exhaustive,
    );

    const estimatedSeconds = PlannerTiming.estimateSessionSeconds(built.blocks, library, equipment);
    const hrPrescription = prescriptionForOverride(archetype, effectiveRideStyle, hrRec, hrZones);
    const requestedPlan: SessionPlan = {
      id: `session-${archetype}-s${seed}-${targetMinutes}m`,
      title: built.title,
      archetype,
      targetMinutes,
      estimatedSeconds,
      focusAreas: built.focusAreas,
      blocks: built.blocks,
      hrPrescription,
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
