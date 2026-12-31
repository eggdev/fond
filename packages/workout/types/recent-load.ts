import type { HeartRateZoneNumber } from '@repo/workout/types/heart-rate';
import type { RideClassStyle, WorkoutArchetype } from '@repo/workout/types/workout';

export type RecentSessionSummary = {
  readonly archetype: WorkoutArchetype;
  readonly date?: string;
  readonly completedAt?: string;
  readonly durationMinutes?: number;
  readonly targetZone?: HeartRateZoneNumber;
  readonly rideStyle?: RideClassStyle;
};

export function inferSessionZone(session: RecentSessionSummary): HeartRateZoneNumber {
  if (session.targetZone !== undefined) {
    return session.targetZone;
  }
  if (session.archetype === 'flow_mobility' || session.rideStyle === 'recovery') {
    return 1;
  }
  if (session.archetype === 'peloton_ride') {
    if (
      session.rideStyle === 'vo2_4x4' ||
      session.rideStyle === 'intervals' ||
      session.rideStyle === 'hills_and_sprints' ||
      session.rideStyle === 'climbs'
    ) {
      return 4;
    }
    return 2;
  }
  if (session.archetype === 'posterior_conditioning') {
    return 4;
  }
  return 2;
}

export function isLowerBodyHeavy(archetype: WorkoutArchetype): boolean {
  return archetype === 'lower_strength' || archetype === 'posterior_conditioning';
}

export function isLegLoading(archetype: WorkoutArchetype): boolean {
  return isLowerBodyHeavy(archetype) || archetype === 'peloton_ride';
}

export function isStrengthArchetype(archetype: WorkoutArchetype): boolean {
  return (
    archetype === 'lower_strength' ||
    archetype === 'upper_push_pull' ||
    archetype === 'pilates_core'
  );
}

function sessionTimestampKey(session: RecentSessionSummary): string | null {
  const date = typeof session.date === 'string' && session.date.length > 0 ? session.date : null;
  const completedAt =
    typeof session.completedAt === 'string' && session.completedAt.length > 0
      ? session.completedAt
      : null;
  if (date !== null && completedAt !== null) {
    return `${date}|${completedAt}`;
  }
  if (date !== null) {
    return date;
  }
  return completedAt;
}

/**
 * Ensures recent sessions are ordered oldest -> newest so `.at(-1)` is always
 * the most recent session, even when an older client sends descending history.
 */
export function normalizeRecentSessions(
  recentSessions: ReadonlyArray<RecentSessionSummary>,
): ReadonlyArray<RecentSessionSummary> {
  if (recentSessions.length <= 1) {
    return recentSessions;
  }
  const hasAllKeys = recentSessions.every((session) => sessionTimestampKey(session) !== null);
  if (!hasAllKeys) {
    return recentSessions;
  }
  return recentSessions
    .map((session, index) => ({ session, index, key: sessionTimestampKey(session) ?? '' }))
    .toSorted((a, b) => a.key.localeCompare(b.key) || a.index - b.index)
    .map((entry) => entry.session);
}

export type RecentLoadContext = {
  readonly last: RecentSessionSummary | undefined;
  readonly lastArch: WorkoutArchetype | undefined;
  readonly lastZone: HeartRateZoneNumber | undefined;
  readonly lastStrengthArch: WorkoutArchetype | undefined;
  readonly lastDayHasLowerStrength: boolean;
  readonly lastDayHasRide: boolean;
  readonly trailingLegDays: number;
  readonly legsFatigued: boolean;
};

function sessionDayKey(session: RecentSessionSummary): string | null {
  if (typeof session.date === 'string' && session.date.length > 0) {
    return session.date;
  }
  if (typeof session.completedAt === 'string' && session.completedAt.length >= 10) {
    return session.completedAt.slice(0, 10);
  }
  return null;
}

function groupRecentByDay(
  ordered: ReadonlyArray<RecentSessionSummary>,
): ReadonlyArray<ReadonlyArray<RecentSessionSummary>> {
  const days: RecentSessionSummary[][] = [];
  let currentKey: string | null = null;
  for (const session of ordered) {
    const key = sessionDayKey(session);
    const prev = days.at(-1);
    if (key !== null && key === currentKey && prev !== undefined) {
      prev.push(session);
    } else {
      days.push([session]);
      currentKey = key;
    }
  }
  return days;
}

export function summarizeRecentLoad(
  ordered: ReadonlyArray<RecentSessionSummary>,
): RecentLoadContext {
  const last = ordered.at(-1);
  const lastArch = last?.archetype;
  const lastZone = last ? inferSessionZone(last) : undefined;
  let lastStrengthArch: WorkoutArchetype | undefined;
  for (let i = ordered.length - 1; i >= 0; i--) {
    const entry = ordered[i];
    if (entry && isStrengthArchetype(entry.archetype)) {
      lastStrengthArch = entry.archetype;
      break;
    }
  }
  const days = groupRecentByDay(ordered);
  const lastDay = days.at(-1) ?? [];
  const lastDayHasLowerStrength = lastDay.some((item) => isLowerBodyHeavy(item.archetype));
  const lastDayHasRide = lastDay.some((item) => item.archetype === 'peloton_ride');
  let trailingLegDays = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const day = days[i] ?? [];
    if (day.some((item) => isLegLoading(item.archetype))) {
      trailingLegDays += 1;
    } else {
      break;
    }
  }
  return {
    last,
    lastArch,
    lastZone,
    lastStrengthArch,
    lastDayHasLowerStrength,
    lastDayHasRide,
    trailingLegDays,
    legsFatigued: trailingLegDays >= 2,
  };
}
