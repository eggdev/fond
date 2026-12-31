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

const MS_PER_DAY = 86_400_000;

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

export function isRecoverySession(session: RecentSessionSummary): boolean {
  return session.archetype === 'flow_mobility' || session.rideStyle === 'recovery';
}

export function isHardSession(session: RecentSessionSummary): boolean {
  return inferSessionZone(session) >= 4;
}

function parseIsoDateUtcMs(dateKey: string | undefined): number | null {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(dateKey)) {
    return null;
  }
  const year = Number(dateKey.slice(0, 4));
  const month = Number(dateKey.slice(5, 7));
  const day = Number(dateKey.slice(8, 10));
  const ms = Date.UTC(year, month - 1, day);
  return Number.isFinite(ms) ? ms : null;
}

/** Whole calendar days from `earlierDate` to `laterDate` (null when either is invalid). */
export function calendarDaysBetween(
  earlierDate: string | undefined,
  laterDate: string | undefined,
): number | null {
  const a = parseIsoDateUtcMs(earlierDate);
  const b = parseIsoDateUtcMs(laterDate);
  if (a === null || b === null) {
    return null;
  }
  return Math.round((b - a) / MS_PER_DAY);
}

/** UTC weekday index (0=Sun..6=Sat) for an ISO YYYY-MM-DD date string, or null if invalid. */
export function isoWeekdayOf(dateKey: string | undefined): number | null {
  const ms = parseIsoDateUtcMs(dateKey);
  return ms === null ? null : new Date(ms).getUTCDay();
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

export function sessionDayKey(session: RecentSessionSummary): string | null {
  if (typeof session.date === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(session.date)) {
    return session.date;
  }
  if (typeof session.completedAt === 'string' && session.completedAt.length >= 10) {
    const prefix = session.completedAt.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/u.test(prefix) ? prefix : null;
  }
  return null;
}

/** Filters dated sessions to the rolling 7-day calendar window ending at `targetDate`. */
export function filterWeeklyWindow(
  ordered: ReadonlyArray<RecentSessionSummary>,
  targetDate?: string,
): ReadonlyArray<RecentSessionSummary> {
  if (parseIsoDateUtcMs(targetDate) === null) {
    return ordered.slice(-7);
  }
  const filtered = ordered.filter((session) => {
    const dayKey = sessionDayKey(session);
    if (dayKey === null) {
      return true;
    }
    const diff = calendarDaysBetween(dayKey, targetDate);
    return diff !== null && diff >= 0 && diff <= 7;
  });
  return filtered.slice(-14);
}

type DayBucket = {
  readonly dayKey: string | null;
  readonly sessions: RecentSessionSummary[];
};

function groupRecentByDay(ordered: ReadonlyArray<RecentSessionSummary>): ReadonlyArray<DayBucket> {
  const days: DayBucket[] = [];
  for (const session of ordered) {
    const key = sessionDayKey(session);
    const prev = days.at(-1);
    if (key !== null && prev !== undefined && prev.dayKey === key) {
      prev.sessions.push(session);
    } else {
      days.push({ dayKey: key, sessions: [session] });
    }
  }
  return days;
}

function dayDistance(
  bucket: DayBucket,
  bucketIndex: number,
  totalBuckets: number,
  targetDate: string | undefined,
): number {
  if (bucket.dayKey !== null && targetDate !== undefined) {
    const diff = calendarDaysBetween(bucket.dayKey, targetDate);
    if (diff !== null && diff >= 0) {
      return diff;
    }
  }
  return totalBuckets - bucketIndex;
}

function daysSinceMatching(
  days: ReadonlyArray<DayBucket>,
  targetDate: string | undefined,
  predicate: (session: RecentSessionSummary) => boolean,
): number | null {
  for (let i = days.length - 1; i >= 0; i--) {
    const bucket = days[i];
    if (bucket && bucket.sessions.some(predicate)) {
      return dayDistance(bucket, i, days.length, targetDate);
    }
  }
  return null;
}

function countConsecutiveDays(
  days: ReadonlyArray<DayBucket>,
  targetDate: string | undefined,
  predicate: (bucket: DayBucket) => boolean,
): number {
  let count = 0;
  let expectedDist = 1;
  const hasTargetDate = parseIsoDateUtcMs(targetDate) !== null;
  for (let i = days.length - 1; i >= 0; i--) {
    const bucket = days[i];
    if (!bucket || !predicate(bucket)) {
      break;
    }
    if (hasTargetDate && bucket.dayKey !== null) {
      const dist = calendarDaysBetween(bucket.dayKey, targetDate);
      if (dist === null) {
        break;
      }
      if (count === 0 && dist === 0) {
        count += 1;
        expectedDist = 1;
        continue;
      }
      if (dist !== expectedDist) {
        break;
      }
      expectedDist += 1;
    }
    count += 1;
  }
  return count;
}

export type RecentLoadContext = {
  readonly last: RecentSessionSummary | undefined;
  readonly lastArch: WorkoutArchetype | undefined;
  readonly lastZone: HeartRateZoneNumber | undefined;
  readonly lastStrengthArch: WorkoutArchetype | undefined;
  readonly daysSinceLastLower: number | null;
  readonly daysSinceLastUpper: number | null;
  readonly daysSinceLastHard: number | null;
  readonly daysSinceLastRide: number | null;
  readonly lastDayHasLowerStrength: boolean;
  readonly lastDayHasRide: boolean;
  readonly trailingLegDays: number;
  readonly consecutiveNonRecoveryDays: number;
  readonly legsFatigued: boolean;
  readonly lowerWithin48h: boolean;
  readonly upperWithin48h: boolean;
  readonly hardWithin48h: boolean;
  readonly needsActiveRecoveryDeload: boolean;
};

export function summarizeRecentLoad(
  ordered: ReadonlyArray<RecentSessionSummary>,
  targetDate?: string,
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
  const daysSinceLastLower = daysSinceMatching(days, targetDate, (s) =>
    isLowerBodyHeavy(s.archetype),
  );
  const daysSinceLastUpper = daysSinceMatching(
    days,
    targetDate,
    (s) => s.archetype === 'upper_push_pull',
  );
  const daysSinceLastHard = daysSinceMatching(days, targetDate, isHardSession);
  const daysSinceLastRide = daysSinceMatching(
    days,
    targetDate,
    (s) => s.archetype === 'peloton_ride',
  );

  const lastDayHasLowerStrength = daysSinceLastLower !== null && daysSinceLastLower <= 1;
  const lastDayHasRide = daysSinceLastRide !== null && daysSinceLastRide <= 1;
  const trailingLegDays = countConsecutiveDays(days, targetDate, (bucket) =>
    bucket.sessions.some((s) => isLegLoading(s.archetype)),
  );
  const consecutiveNonRecoveryDays = countConsecutiveDays(
    days,
    targetDate,
    (bucket) => !bucket.sessions.every(isRecoverySession),
  );

  return {
    last,
    lastArch,
    lastZone,
    lastStrengthArch,
    daysSinceLastLower,
    daysSinceLastUpper,
    daysSinceLastHard,
    daysSinceLastRide,
    lastDayHasLowerStrength,
    lastDayHasRide,
    trailingLegDays,
    consecutiveNonRecoveryDays,
    legsFatigued: trailingLegDays >= 2,
    lowerWithin48h: daysSinceLastLower !== null && daysSinceLastLower < 2,
    upperWithin48h: daysSinceLastUpper !== null && daysSinceLastUpper < 2,
    hardWithin48h: daysSinceLastHard !== null && daysSinceLastHard < 2,
    needsActiveRecoveryDeload: consecutiveNonRecoveryDays >= 5,
  };
}
