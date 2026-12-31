import type { RecentVitalDay } from '@repo/workout/types/heart-rate';
import * as RecentLoad from '@repo/workout/types/recent-load';
import type { RecentSessionSummary } from '@repo/workout/types/recent-load';
import type { HealthDaySummary } from '@repo/workout/ui/health-bridge';

export type ExternalHealthActivityType =
  | 'cycling'
  | 'running'
  | 'hiit'
  | 'strength'
  | 'pilates'
  | 'mobility'
  | 'other';

export type ExternalHealthWorkout = {
  readonly activityType: ExternalHealthActivityType;
  readonly durationMinutes: number;
  readonly activeKcal?: number | undefined;
  readonly completedAt?: string | undefined;
  readonly isFondExport?: boolean | undefined;
};

const MIN_EXTERNAL_WORKOUT_MINUTES = 10;
const HARD_EFFORT_KCAL_PER_MIN = 10;

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function parseExternalActivity(value: unknown): ExternalHealthActivityType {
  if (
    value === 'cycling' ||
    value === 'running' ||
    value === 'hiit' ||
    value === 'strength' ||
    value === 'pilates' ||
    value === 'mobility'
  ) {
    return value;
  }
  return 'other';
}

/** Normalizes raw HealthKit workout arrays returned by the native iOS bridge. */
export function normalizeExternalWorkouts(raw: unknown): ExternalHealthWorkout[] | undefined {
  if (!globalThis.Array.isArray(raw)) {
    return undefined;
  }
  const items: ExternalHealthWorkout[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const durationMinutes = finiteNumber(entry['durationMinutes']);
    if (durationMinutes === undefined || durationMinutes <= 0) {
      continue;
    }
    const activeKcal = finiteNumber(entry['activeKcal']);
    const completedAt = nonEmptyString(entry['completedAt']);
    items.push({
      activityType: parseExternalActivity(entry['activityType']),
      durationMinutes: Math.round(durationMinutes),
      ...(activeKcal === undefined ? {} : { activeKcal: Math.round(activeKcal) }),
      ...(completedAt === undefined ? {} : { completedAt }),
      ...(entry['isFondExport'] === true ? { isFondExport: true } : {}),
    });
  }
  return items.length > 0 ? items : undefined;
}

/** Projects HealthKit/ATH daily summaries to `RecentVitalDay` while preserving source isolation tags. */
export function toRecentVitalDays(
  days: ReadonlyArray<
    Pick<
      HealthDaySummary,
      | 'date'
      | 'restingHrBpm'
      | 'rhrSourceId'
      | 'hrvMs'
      | 'hrvStatistic'
      | 'hrvSourceId'
      | 'sleepHours'
      | 'peakHrBpm'
    >
  >,
): RecentVitalDay[] {
  return days.map((day) => ({
    date: day.date,
    ...(day.restingHrBpm === undefined ? {} : { restingHrBpm: day.restingHrBpm }),
    ...(day.rhrSourceId === undefined ? {} : { rhrSourceId: day.rhrSourceId }),
    ...(day.hrvMs === undefined ? {} : { hrvMs: day.hrvMs }),
    ...(day.hrvStatistic === undefined ? {} : { hrvStatistic: day.hrvStatistic }),
    ...(day.hrvSourceId === undefined ? {} : { hrvSourceId: day.hrvSourceId }),
    ...(day.sleepHours === undefined ? {} : { sleepHours: day.sleepHours }),
    ...(day.peakHrBpm === undefined ? {} : { peakHrBpm: day.peakHrBpm }),
  }));
}

function mapExternalWorkoutToSession(
  date: string,
  workout: ExternalHealthWorkout,
): RecentSessionSummary | null {
  if (workout.isFondExport === true || workout.durationMinutes < MIN_EXTERNAL_WORKOUT_MINUTES) {
    return null;
  }
  const kcalPerMin =
    workout.activeKcal !== undefined && workout.durationMinutes > 0
      ? workout.activeKcal / workout.durationMinutes
      : 0;
  const isHard = kcalPerMin >= HARD_EFFORT_KCAL_PER_MIN;
  const base = {
    date,
    ...(workout.completedAt === undefined ? {} : { completedAt: workout.completedAt }),
    durationMinutes: workout.durationMinutes,
  };

  if (workout.activityType === 'cycling') {
    return {
      ...base,
      archetype: 'peloton_ride',
      rideStyle: isHard ? 'intervals' : 'zone2_base',
      targetZone: isHard ? 4 : 2,
    };
  }
  if (workout.activityType === 'hiit') {
    return { ...base, archetype: 'posterior_conditioning', targetZone: 4 };
  }
  if (workout.activityType === 'running') {
    return isHard
      ? { ...base, archetype: 'posterior_conditioning', targetZone: 4 }
      : { ...base, archetype: 'peloton_ride', rideStyle: 'zone2_base', targetZone: 2 };
  }
  if (workout.activityType === 'strength') {
    return { ...base, archetype: 'lower_strength', targetZone: 2 };
  }
  if (workout.activityType === 'pilates') {
    return { ...base, archetype: 'pilates_core', targetZone: 2 };
  }
  if (workout.activityType === 'mobility') {
    return { ...base, archetype: 'flow_mobility', targetZone: 1 };
  }
  return null;
}

/**
 * Converts external Apple Health workouts (Peloton app rides, runs, gym lifts) into
 * scheduler `RecentSessionSummary` entries while deduplicating against Fond sessions.
 */
export function externalWorkoutsToRecentSessions(
  days: ReadonlyArray<Pick<HealthDaySummary, 'date' | 'workouts'>>,
  existingSessions: ReadonlyArray<RecentSessionSummary> = [],
): RecentSessionSummary[] {
  const existingKeys = new Set<string>();
  for (const session of existingSessions) {
    const dayKey = RecentLoad.sessionDayKey(session);
    if (dayKey !== null) {
      existingKeys.add(`${dayKey}:${session.archetype}`);
    }
  }

  const mapped: RecentSessionSummary[] = [];
  for (const day of days) {
    if (!day.workouts || day.workouts.length === 0) {
      continue;
    }
    for (const workout of day.workouts) {
      const candidate = mapExternalWorkoutToSession(day.date, workout);
      if (candidate === null) {
        continue;
      }
      if (existingKeys.has(`${day.date}:${candidate.archetype}`)) {
        continue;
      }
      mapped.push(candidate);
    }
  }
  return mapped;
}

/** Merges Fond completed sessions with external Apple Health workouts in chronological order. */
export function mergeFondAndHealthSessions(
  fondSessions: ReadonlyArray<RecentSessionSummary>,
  days: ReadonlyArray<Pick<HealthDaySummary, 'date' | 'workouts'>>,
): ReadonlyArray<RecentSessionSummary> {
  const external = externalWorkoutsToRecentSessions(days, fondSessions);
  if (external.length === 0) {
    return RecentLoad.normalizeRecentSessions(fondSessions);
  }
  return RecentLoad.normalizeRecentSessions([...fondSessions, ...external]).slice(-14);
}
