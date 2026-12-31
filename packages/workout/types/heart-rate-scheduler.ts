import type {
  HeartRateProfile,
  HeartRateSplitModel,
  HeartRateZoneNumber,
  ReadinessAssessment,
  RecentVitalDay,
  SessionHeartRatePrescription,
  WeeklyZoneBudget,
} from '@repo/workout/types/heart-rate';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import type { RecentLoadContext, RecentSessionSummary } from '@repo/workout/types/recent-load';
import * as RecentLoad from '@repo/workout/types/recent-load';
import type {
  ImpactLevel,
  IntensityLevel,
  RideClassStyle,
  WorkoutArchetype,
} from '@repo/workout/types/workout';

export type HeartRateSessionRecommendation = {
  readonly archetype: WorkoutArchetype;
  readonly rideStyle?: RideClassStyle;
  readonly targetZone: HeartRateZoneNumber;
  readonly maxIntensity?: IntensityLevel;
  readonly maxImpact?: ImpactLevel;
  readonly readiness: ReadinessAssessment;
  readonly weeklyBudget: WeeklyZoneBudget;
  readonly prescription: SessionHeartRatePrescription;
};

/** Computes the rolling 7-day polarized zone distribution (Z1-Z2 easy vs Z3 vs Z4-Z5 hard). */
export function summarizeWeeklyZoneBudget(
  recentSessions: ReadonlyArray<RecentSessionSummary>,
  splitModel: HeartRateSplitModel = 'hybrid',
  targetDate?: string,
): WeeklyZoneBudget {
  const window = RecentLoad.filterWeeklyWindow(recentSessions, targetDate);
  let easyMinutes = 0;
  let moderateMinutes = 0;
  let hardMinutes = 0;
  let zone2Sessions = 0;
  let hardCardioSessions = 0;
  let strengthSessions = 0;
  let recoverySessions = 0;

  for (const session of window) {
    const mins = Math.max(10, Math.round(session.durationMinutes ?? 30));
    const zone = RecentLoad.inferSessionZone(session);
    if (zone <= 2) {
      easyMinutes += mins;
    } else if (zone === 3) {
      moderateMinutes += mins;
    } else {
      easyMinutes += Math.round(mins * 0.4);
      hardMinutes += Math.round(mins * 0.6);
    }

    if (
      session.archetype === 'lower_strength' ||
      session.archetype === 'upper_push_pull' ||
      session.archetype === 'pilates_core'
    ) {
      strengthSessions += 1;
    } else if (session.archetype === 'flow_mobility' || session.rideStyle === 'recovery') {
      recoverySessions += 1;
    } else if (zone >= 4) {
      hardCardioSessions += 1;
    } else {
      zone2Sessions += 1;
    }
  }

  const totalMinutes = easyMinutes + moderateMinutes + hardMinutes;
  const easyPct = totalMinutes > 0 ? Math.round((easyMinutes / totalMinutes) * 100) : 80;
  const hardPct = totalMinutes > 0 ? Math.round((hardMinutes / totalMinutes) * 100) : 0;
  const targetEasyPct = splitModel === 'cardio_first' ? 80 : 78;

  const summary =
    totalMinutes === 0
      ? 'Start your week with Zone 2 aerobic base or balanced strength.'
      : `${easyPct}% easy (Z1-Z2) · ${hardPct}% hard (Z4-Z5) across ${window.length} recent sessions.`;

  return {
    easyMinutes,
    moderateMinutes,
    hardMinutes,
    totalMinutes,
    easyPct,
    hardPct,
    targetEasyPct,
    zone2Sessions,
    hardCardioSessions,
    strengthSessions,
    recoverySessions,
    summary,
  };
}

type SplitTargets = {
  readonly strength: number;
  readonly zone2: number;
  readonly hardCardio: number;
};

function targetsForSplit(split: HeartRateSplitModel, scheduledDaysCount?: number): SplitTargets {
  const compact = scheduledDaysCount !== undefined && scheduledDaysCount <= 3;
  const medium = scheduledDaysCount === 4;
  if (split === 'cardio_first') {
    if (compact) {
      return { strength: 1, zone2: 1, hardCardio: 1 };
    }
    return medium
      ? { strength: 1, zone2: 2, hardCardio: 1 }
      : { strength: 1, zone2: 3, hardCardio: 1 };
  }
  if (split === 'strength_first') {
    if (compact) {
      return { strength: 2, zone2: 1, hardCardio: 0 };
    }
    return medium
      ? { strength: 2, zone2: 2, hardCardio: 0 }
      : { strength: 3, zone2: 2, hardCardio: 0 };
  }
  if (compact) {
    return { strength: 2, zone2: 1, hardCardio: 0 };
  }
  return medium
    ? { strength: 2, zone2: 1, hardCardio: 1 }
    : { strength: 2, zone2: 2, hardCardio: 1 };
}

function pickStrengthArchetype(
  load: RecentLoadContext,
  hasPilatesBoard: boolean,
): WorkoutArchetype {
  const lowerBlocked =
    load.lowerWithin48h ||
    load.hardWithin48h ||
    load.lastDayHasLowerStrength ||
    load.lastDayHasRide ||
    load.legsFatigued;
  const upperBlocked = load.upperWithin48h;

  if (lowerBlocked || load.lastStrengthArch === 'lower_strength') {
    if (!upperBlocked) {
      return 'upper_push_pull';
    }
    return hasPilatesBoard && load.lastArch !== 'pilates_core' ? 'pilates_core' : 'flow_mobility';
  }
  if (upperBlocked || load.lastStrengthArch === 'upper_push_pull') {
    if (hasPilatesBoard && load.lastArch !== 'pilates_core') {
      return 'pilates_core';
    }
    return 'lower_strength';
  }
  return 'lower_strength';
}

function chooseLegRecoverySession(
  load: RecentLoadContext,
  hasPilatesBoard: boolean,
): {
  readonly archetype: WorkoutArchetype;
  readonly targetZone: HeartRateZoneNumber;
  readonly rationale: string;
} {
  if (!load.upperWithin48h && load.lastStrengthArch !== 'upper_push_pull') {
    return {
      archetype: 'upper_push_pull',
      targetZone: 2,
      rationale:
        'Upper-body strength gives your legs a 48h recovery bridge after consecutive lower-body and cycling load.',
    };
  }
  if (hasPilatesBoard && load.lastArch !== 'pilates_core') {
    return {
      archetype: 'pilates_core',
      targetZone: 2,
      rationale:
        'Low-impact Pilates core lets your legs recover after consecutive lower-body days.',
    };
  }
  return {
    archetype: 'flow_mobility',
    targetZone: 1,
    rationale: 'Active Zone 1 mobility lets your legs recover after consecutive lower-body days.',
  };
}

function rationaleForStrengthPick(strengthPick: WorkoutArchetype): string {
  if (strengthPick === 'pilates_core') {
    return 'Low-impact Pilates reformer board session targeting core control, posture, and full-body stability.';
  }
  if (strengthPick === 'flow_mobility') {
    return 'Active Zone 1 mobility respects the 48h upper and lower strength recovery windows.';
  }
  return 'Balanced strength session paced by HR recovery (start next set once HR dips into Zone 2).';
}

function chooseGreenSession(
  recentSessions: ReadonlyArray<RecentSessionSummary>,
  budget: WeeklyZoneBudget,
  splitModel: HeartRateSplitModel,
  hasBike: boolean,
  hasPilatesBoard: boolean,
  targetDate?: string,
  scheduledDaysCount?: number,
): {
  readonly archetype: WorkoutArchetype;
  readonly rideStyle?: RideClassStyle;
  readonly targetZone: HeartRateZoneNumber;
  readonly rationale: string;
} {
  const targets = targetsForSplit(splitModel, scheduledDaysCount);
  const load = RecentLoad.summarizeRecentLoad(recentSessions, targetDate);
  const { lastArch } = load;
  const hardBlocked = load.lowerWithin48h || load.hardWithin48h || load.legsFatigued;

  if (load.needsActiveRecoveryDeload) {
    return {
      archetype: 'flow_mobility',
      targetZone: 1,
      rationale:
        'Active Zone 1 mobility deload after 5+ consecutive training days clears fatigue while keeping your streak moving.',
    };
  }

  if (load.legsFatigued) {
    return chooseLegRecoverySession(load, hasPilatesBoard);
  }

  if (hasBike && budget.zone2Sessions < targets.zone2 && !load.lastDayHasRide) {
    return {
      archetype: 'peloton_ride',
      rideStyle: 'zone2_base',
      targetZone: 2,
      rationale:
        'Zone 2 aerobic base builds mitochondrial capacity with near-zero strength interference.',
    };
  }

  if (budget.hardCardioSessions < targets.hardCardio && !hardBlocked && budget.easyPct >= 72) {
    return hasBike
      ? {
          archetype: 'peloton_ride',
          rideStyle: 'vo2_4x4',
          targetZone: 4,
          rationale:
            'Weekly high-intensity stimulus (4x4 Z4-Z5 intervals) spaced ≥48h away from lower-body strength and prior hard work.',
        }
      : {
          archetype: 'posterior_conditioning',
          targetZone: 4,
          rationale:
            'Weekly high-intensity conditioning stimulus spaced ≥48h away from lower-body strength and prior hard work.',
        };
  }

  if (budget.strengthSessions < targets.strength) {
    const strengthPick = pickStrengthArchetype(load, hasPilatesBoard);
    return {
      archetype: strengthPick,
      targetZone: strengthPick === 'flow_mobility' ? 1 : 2,
      rationale: rationaleForStrengthPick(strengthPick),
    };
  }

  if (hasPilatesBoard && lastArch !== 'pilates_core' && (load.lastDayHasRide || !hasBike)) {
    return {
      archetype: 'pilates_core',
      targetZone: 2,
      rationale:
        'Weekly strength & cardio goals met — adding a low-impact Pilates reformer board core session.',
    };
  }

  if (hasBike && !load.lastDayHasRide) {
    return {
      archetype: 'peloton_ride',
      rideStyle: 'zone2_base',
      targetZone: 2,
      rationale: 'Weekly strength & hard goals met — adding low-fatigue Zone 2 aerobic volume.',
    };
  }

  return {
    archetype: 'flow_mobility',
    targetZone: 1,
    rationale: 'Active Zone 1 mobility keeps your streak moving while aiding recovery.',
  };
}

function buildRedReadinessSession(
  recent: ReadonlyArray<RecentSessionSummary>,
  hasBike: boolean,
  readiness: ReadinessAssessment,
  weeklyBudget: WeeklyZoneBudget,
  z1: ReturnType<typeof HeartRate.getZoneBand>,
): HeartRateSessionRecommendation {
  const archetype: WorkoutArchetype =
    hasBike && recent.at(-1)?.archetype === 'flow_mobility' ? 'peloton_ride' : 'flow_mobility';
  const rideStyle: RideClassStyle | undefined =
    archetype === 'peloton_ride' ? 'recovery' : undefined;
  return {
    archetype,
    ...(rideStyle === undefined ? {} : { rideStyle }),
    targetZone: 1,
    maxIntensity: 1,
    maxImpact: 'none',
    readiness,
    weeklyBudget,
    prescription: {
      targetZone: 1,
      zoneName: z1.name,
      minBpm: z1.minBpm,
      maxBpm: z1.maxBpm,
      readiness: 'red',
      rationale: readiness.rationale,
    },
  };
}

function buildAmberReadinessSession(
  recent: ReadonlyArray<RecentSessionSummary>,
  hasBike: boolean,
  hasPilatesBoard: boolean,
  readiness: ReadinessAssessment,
  weeklyBudget: WeeklyZoneBudget,
  z2: ReturnType<typeof HeartRate.getZoneBand>,
  targetDate?: string,
): HeartRateSessionRecommendation {
  const load = RecentLoad.summarizeRecentLoad(recent, targetDate);
  const useZone2Bike = hasBike && !load.lastDayHasRide && !load.legsFatigued;
  let archetype: WorkoutArchetype = load.upperWithin48h ? 'flow_mobility' : 'upper_push_pull';
  if (useZone2Bike) {
    archetype = 'peloton_ride';
  } else if (hasPilatesBoard && load.lastArch !== 'pilates_core' && !load.legsFatigued) {
    archetype = 'pilates_core';
  } else if (
    hasPilatesBoard &&
    (load.lastStrengthArch === 'upper_push_pull' || load.upperWithin48h)
  ) {
    archetype = 'pilates_core';
  }
  const rideStyle: RideClassStyle | undefined = useZone2Bike ? 'zone2_base' : undefined;
  return {
    archetype,
    ...(rideStyle === undefined ? {} : { rideStyle }),
    targetZone: 2,
    maxIntensity: 2,
    maxImpact: 'low',
    readiness,
    weeklyBudget,
    prescription: {
      targetZone: 2,
      zoneName: z2.name,
      minBpm: z2.minBpm,
      maxBpm: z2.maxBpm,
      readiness: 'amber',
      rationale: readiness.rationale,
      recoveryRestCeilingBpm: z2.maxBpm,
    },
  };
}

function buildScheduledRestDaySession(
  recent: ReadonlyArray<RecentSessionSummary>,
  hasBike: boolean,
  readiness: ReadinessAssessment,
  weeklyBudget: WeeklyZoneBudget,
  z1: ReturnType<typeof HeartRate.getZoneBand>,
): HeartRateSessionRecommendation {
  const archetype: WorkoutArchetype =
    hasBike && recent.at(-1)?.archetype === 'flow_mobility' ? 'peloton_ride' : 'flow_mobility';
  const rideStyle: RideClassStyle | undefined =
    archetype === 'peloton_ride' ? 'recovery' : undefined;
  return {
    archetype,
    ...(rideStyle === undefined ? {} : { rideStyle }),
    targetZone: 1,
    maxIntensity: 1,
    maxImpact: 'none',
    readiness,
    weeklyBudget,
    prescription: {
      targetZone: 1,
      zoneName: z1.name,
      minBpm: z1.minBpm,
      maxBpm: z1.maxBpm,
      readiness: readiness.level,
      rationale:
        archetype === 'peloton_ride'
          ? 'Scheduled rest day — easy Zone 1 flush spin supports recovery between training days.'
          : 'Scheduled rest day — active Zone 1 mobility supports recovery between training days.',
    },
  };
}

function needsRecoveryCeiling(archetype: WorkoutArchetype): boolean {
  return (
    archetype === 'lower_strength' ||
    archetype === 'upper_push_pull' ||
    archetype === 'pilates_core'
  );
}

/**
 * Recommends today's optimal archetype, ride style, and Karvonen HR target zone
 * using daily HRV/RHR readiness, rolling 7-day 80/20 zone budget, weekly rest schedule,
 * and concurrent-training spacing.
 */
export function recommendHeartRateSession(options: {
  readonly profile: HeartRateProfile;
  readonly targetDate?: string;
  readonly scheduledWeekdays?: ReadonlyArray<number>;
  readonly vitals?: ReadonlyArray<RecentVitalDay>;
  readonly recentSessions?: ReadonlyArray<RecentSessionSummary>;
  readonly hasBike: boolean;
  readonly hasPilatesBoard?: boolean;
}): HeartRateSessionRecommendation {
  const hasPilatesBoard = options.hasPilatesBoard === true;
  const zones = HeartRate.computeKarvonenZones(options.profile);
  const readiness = HeartRate.assessDailyReadiness(options.vitals ?? []);
  const recent = RecentLoad.normalizeRecentSessions(options.recentSessions ?? []);
  const weeklyBudget = summarizeWeeklyZoneBudget(
    recent,
    options.profile.splitModel,
    options.targetDate,
  );

  const z1 = HeartRate.getZoneBand(zones, 1);
  const z2 = HeartRate.getZoneBand(zones, 2);

  if (options.profile.autoAdapt && readiness.level === 'red') {
    return buildRedReadinessSession(recent, options.hasBike, readiness, weeklyBudget, z1);
  }

  const weekday = RecentLoad.isoWeekdayOf(options.targetDate);
  const scheduled = options.scheduledWeekdays;
  if (
    options.profile.autoAdapt &&
    weekday !== null &&
    scheduled !== undefined &&
    scheduled.length > 0 &&
    !scheduled.includes(weekday)
  ) {
    return buildScheduledRestDaySession(recent, options.hasBike, readiness, weeklyBudget, z1);
  }

  if (options.profile.autoAdapt && readiness.level === 'amber') {
    return buildAmberReadinessSession(
      recent,
      options.hasBike,
      hasPilatesBoard,
      readiness,
      weeklyBudget,
      z2,
      options.targetDate,
    );
  }

  const pick = chooseGreenSession(
    recent,
    weeklyBudget,
    options.profile.splitModel,
    options.hasBike,
    hasPilatesBoard,
    options.targetDate,
    scheduled && scheduled.length > 0 ? scheduled.length : undefined,
  );
  const band = HeartRate.getZoneBand(zones, pick.targetZone);
  return {
    archetype: pick.archetype,
    ...(pick.rideStyle === undefined ? {} : { rideStyle: pick.rideStyle }),
    targetZone: pick.targetZone,
    readiness,
    weeklyBudget,
    prescription: {
      targetZone: pick.targetZone,
      zoneName: band.name,
      minBpm: band.minBpm,
      maxBpm: band.maxBpm,
      readiness: readiness.level,
      rationale: pick.rationale,
      ...(needsRecoveryCeiling(pick.archetype) ? { recoveryRestCeilingBpm: z2.maxBpm } : {}),
    },
  };
}
