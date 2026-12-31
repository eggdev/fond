import type {
  HeartRateProfile,
  HeartRateProfileInput,
  HeartRateZoneBand,
  HeartRateZoneNumber,
  ReadinessAssessment,
  ReadinessLevel,
  RecentVitalDay,
} from '@repo/workout/types/heart-rate';
import type { RideClassStyle, RideEffort } from '@repo/workout/types/workout';

const DEFAULT_AGE_YEARS = 34;
const DEFAULT_RESTING_HR_BPM = 60;

type ZoneDefinition = {
  readonly zone: HeartRateZoneNumber;
  readonly name: string;
  readonly shortLabel: string;
  readonly pctLow: number;
  readonly pctHigh: number;
  readonly purpose: string;
};

const ZONE_DEFINITIONS: ReadonlyArray<ZoneDefinition> = [
  {
    zone: 1,
    name: 'Active Recovery',
    shortLabel: 'Z1 Recovery',
    pctLow: 0.5,
    pctHigh: 0.6,
    purpose: 'Warm-up, flush spin, and parasympathetic recovery.',
  },
  {
    zone: 2,
    name: 'Aerobic Base',
    shortLabel: 'Z2 Base',
    pctLow: 0.6,
    pctHigh: 0.7,
    purpose: 'Conversational endurance; builds mitochondria with minimal strength interference.',
  },
  {
    zone: 3,
    name: 'Aerobic Tempo',
    shortLabel: 'Z3 Tempo',
    pctLow: 0.7,
    pctHigh: 0.8,
    purpose: 'Moderate steady work; use sparingly to avoid gray-zone fatigue.',
  },
  {
    zone: 4,
    name: 'Lactate Threshold',
    shortLabel: 'Z4 Threshold',
    pctLow: 0.8,
    pctHigh: 0.9,
    purpose: 'Hard sustained climbs and threshold intervals.',
  },
  {
    zone: 5,
    name: 'VO2max Peak',
    shortLabel: 'Z5 VO2max',
    pctLow: 0.9,
    pctHigh: 1,
    purpose: 'Short maximal aerobic intervals (4x4 / sprints) capped at 1-2x/week.',
  },
];

const FALLBACK_ZONE_BAND: HeartRateZoneBand = {
  zone: 2,
  name: 'Aerobic Base',
  shortLabel: 'Z2 Base',
  pctLow: 0.6,
  pctHigh: 0.7,
  minBpm: 134,
  maxBpm: 147,
  purpose: 'Conversational endurance; builds mitochondria with minimal strength interference.',
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function median(values: ReadonlyArray<number>): number | undefined {
  if (values.length === 0) {
    return undefined;
  }
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  const lo = sorted[mid - 1];
  const hi = sorted[mid];
  return lo !== undefined && hi !== undefined ? (lo + hi) / 2 : sorted[0];
}

function mean(values: ReadonlyArray<number>): number {
  let sum = 0;
  for (const v of values) {
    sum += v;
  }
  return sum / Math.max(1, values.length);
}

function stdDev(values: ReadonlyArray<number>, avg: number): number {
  if (values.length < 2) {
    return 0;
  }
  let sq = 0;
  for (const v of values) {
    const d = v - avg;
    sq += d * d;
  }
  return Math.sqrt(sq / values.length);
}

function positiveFinite(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

/** Tanaka (2001) population-validated max HR prediction: 208 - 0.7 * age. */
export function estimateMaxHrTanaka(ageYears: number): number {
  const clampedAge = clamp(Math.round(ageYears), 16, 95);
  return Math.round(208 - 0.7 * clampedAge);
}

/** Resolves effective age, resting HR (HealthKit 7-day median or manual), and max HR. */
export function resolveHeartRateProfile(
  input: HeartRateProfileInput = {},
  vitals: ReadonlyArray<RecentVitalDay> = [],
): HeartRateProfile {
  const ageYears = clamp(Math.round(input.ageYears ?? DEFAULT_AGE_YEARS), 16, 95);
  const tanakaMax = estimateMaxHrTanaka(ageYears);

  const healthRhrs = vitals
    .map((day) => day.restingHrBpm)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 35 && v <= 115);
  const medianRhr = median(healthRhrs);

  let restingHrBpm = DEFAULT_RESTING_HR_BPM;
  let restingHrSource: HeartRateProfile['restingHrSource'] = 'default';
  if (typeof input.restingHrBpm === 'number' && Number.isFinite(input.restingHrBpm)) {
    restingHrBpm = clamp(Math.round(input.restingHrBpm), 35, 115);
    restingHrSource = 'manual';
  } else if (medianRhr !== undefined) {
    restingHrBpm = clamp(Math.round(medianRhr), 35, 115);
    restingHrSource = 'healthkit';
  }

  const observedPeaks = vitals
    .map((day) => day.peakHrBpm)
    .filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 130 && v <= 225,
    );
  const observedMax = observedPeaks.length > 0 ? Math.max(...observedPeaks) : undefined;

  let maxHrBpm = tanakaMax;
  let maxHrSource: HeartRateProfile['maxHrSource'] = 'tanaka';
  if (typeof input.maxHrBpm === 'number' && Number.isFinite(input.maxHrBpm)) {
    maxHrBpm = clamp(Math.round(input.maxHrBpm), Math.max(130, restingHrBpm + 40), 225);
    maxHrSource = 'manual';
  } else if (observedMax !== undefined && observedMax > tanakaMax) {
    maxHrBpm = clamp(Math.round(observedMax), Math.max(130, restingHrBpm + 40), 225);
    maxHrSource = 'observed';
  }

  return {
    ageYears,
    restingHrBpm,
    maxHrBpm,
    maxHrSource,
    restingHrSource,
    splitModel: input.splitModel ?? 'hybrid',
    autoAdapt: input.autoAdapt ?? true,
  };
}

/** Karvonen Heart Rate Reserve (% HRR) 5-zone calculator: RHR + (% * (HRmax - RHR)). */
export function computeKarvonenZones(profile: HeartRateProfile): ReadonlyArray<HeartRateZoneBand> {
  const reserve = Math.max(40, profile.maxHrBpm - profile.restingHrBpm);
  return ZONE_DEFINITIONS.map((def) => ({
    zone: def.zone,
    name: def.name,
    shortLabel: def.shortLabel,
    pctLow: def.pctLow,
    pctHigh: def.pctHigh,
    minBpm: Math.round(profile.restingHrBpm + def.pctLow * reserve),
    maxBpm: Math.round(profile.restingHrBpm + def.pctHigh * reserve),
    purpose: def.purpose,
  }));
}

export function getZoneBand(
  zones: ReadonlyArray<HeartRateZoneBand>,
  zone: HeartRateZoneNumber,
): HeartRateZoneBand {
  return zones[zone - 1] ?? zones[1] ?? zones[0] ?? FALLBACK_ZONE_BAND;
}

export function formatZoneBadge(band: HeartRateZoneBand): string {
  return `Zone ${band.zone} · ${band.minBpm}-${band.maxBpm} bpm`;
}

function resolveReadinessLevel(
  hrvZScore: number | undefined,
  rhrDeltaBpm: number | undefined,
  sleepHours: number | undefined,
): ReadinessLevel {
  if (
    (hrvZScore !== undefined && hrvZScore <= -1.5) ||
    (rhrDeltaBpm !== undefined && rhrDeltaBpm >= 7) ||
    (sleepHours !== undefined && sleepHours < 5)
  ) {
    return 'red';
  }
  if (
    (hrvZScore !== undefined && hrvZScore < -0.5) ||
    (rhrDeltaBpm !== undefined && rhrDeltaBpm >= 4) ||
    (sleepHours !== undefined && sleepHours < 6)
  ) {
    return 'amber';
  }
  return 'green';
}

function buildReadinessCopy(
  level: ReadinessLevel,
  hrvMs: number | undefined,
  hrvBaselineMs: number | undefined,
  rhrDeltaBpm: number | undefined,
  sleepHours: number | undefined,
): { readonly label: string; readonly rationale: string } {
  if (level === 'red') {
    const notes: string[] = [];
    if (hrvMs !== undefined && hrvBaselineMs !== undefined) {
      notes.push(`HRV ${Math.round(hrvMs)} ms vs ${Math.round(hrvBaselineMs)} ms baseline`);
    }
    if (rhrDeltaBpm !== undefined && rhrDeltaBpm >= 5) {
      notes.push(`RHR +${Math.round(rhrDeltaBpm)} bpm`);
    }
    if (sleepHours !== undefined && sleepHours < 5.5) {
      notes.push(`${sleepHours.toFixed(1)}h sleep`);
    }
    return {
      label: 'Recover (Zone 1)',
      rationale: `${notes.join(', ') || 'Suppressed recovery signals'} — shifting to Zone 1 active recovery protects consistency.`,
    };
  }
  if (level === 'amber') {
    const notes: string[] = [];
    if (hrvMs !== undefined && hrvBaselineMs !== undefined) {
      notes.push(`HRV ${Math.round(hrvMs)} ms vs ${Math.round(hrvBaselineMs)} ms baseline`);
    }
    if (rhrDeltaBpm !== undefined && rhrDeltaBpm >= 4) {
      notes.push(`RHR +${Math.round(rhrDeltaBpm)} bpm`);
    }
    if (sleepHours !== undefined && sleepHours < 6) {
      notes.push(`${sleepHours.toFixed(1)}h sleep`);
    }
    return {
      label: 'Dial back (Zone 2)',
      rationale: `${notes.join(', ') || 'Mild fatigue'} — favoring Zone 2 aerobic base or moderate strength today.`,
    };
  }
  if (hrvMs !== undefined || rhrDeltaBpm !== undefined) {
    return {
      label: 'Ready to train',
      rationale: 'HRV and resting HR are within your 7-day baseline — cleared for full intensity.',
    };
  }
  return {
    label: 'Ready (no vitals yet)',
    rationale: 'Connect Apple Health or enter resting HR in Settings to unlock HRV readiness.',
  };
}

function matchesHrvSeries(candidate: RecentVitalDay, latest: RecentVitalDay): boolean {
  if (
    latest.hrvStatistic !== undefined &&
    candidate.hrvStatistic !== undefined &&
    candidate.hrvStatistic !== latest.hrvStatistic
  ) {
    return false;
  }
  if (
    latest.hrvSourceId !== undefined &&
    candidate.hrvSourceId !== undefined &&
    candidate.hrvSourceId !== latest.hrvSourceId
  ) {
    return false;
  }
  if (latest.hrvStatistic !== undefined && candidate.hrvStatistic === undefined) {
    return false;
  }
  if (latest.hrvSourceId !== undefined && candidate.hrvSourceId === undefined) {
    return false;
  }
  return true;
}

function matchesRhrSeries(candidate: RecentVitalDay, latest: RecentVitalDay): boolean {
  if (latest.rhrSourceId === undefined) {
    return true;
  }
  return candidate.rhrSourceId === latest.rhrSourceId;
}

function computeHrvStats(
  latest: RecentVitalDay,
  latestHrv: number | undefined,
  prior: ReadonlyArray<RecentVitalDay>,
): { readonly hrvBaselineMs?: number; readonly hrvZScore?: number } {
  const priorHrv = prior
    .filter((day) => matchesHrvSeries(day, latest))
    .map((d) => positiveFinite(d.hrvMs))
    .filter((v): v is number => v !== undefined);
  if (latestHrv === undefined || priorHrv.length < 2) {
    return {};
  }
  const lnPrior = priorHrv.map((v) => Math.log(v));
  const lnAvg = mean(lnPrior);
  const lnSd = Math.max(0.12, stdDev(lnPrior, lnAvg));
  return {
    hrvBaselineMs: Math.round(Math.exp(lnAvg)),
    hrvZScore: Math.round(((Math.log(latestHrv) - lnAvg) / lnSd) * 100) / 100,
  };
}

function computeRhrStats(
  latest: RecentVitalDay,
  latestRhr: number | undefined,
  prior: ReadonlyArray<RecentVitalDay>,
): { readonly rhrBaselineBpm?: number; readonly rhrDeltaBpm?: number } {
  const priorRhr = prior
    .filter((day) => matchesRhrSeries(day, latest))
    .map((d) => positiveFinite(d.restingHrBpm))
    .filter((v): v is number => v !== undefined);
  const base = median(priorRhr);
  if (base === undefined) {
    return {};
  }
  return {
    rhrBaselineBpm: Math.round(base),
    ...(latestRhr === undefined ? {} : { rhrDeltaBpm: Math.round((latestRhr - base) * 10) / 10 }),
  };
}

function findLatestMetricDay(
  ordered: ReadonlyArray<RecentVitalDay>,
  read: (day: RecentVitalDay) => number | undefined,
): { readonly day: RecentVitalDay; readonly index: number; readonly value: number } | null {
  const minIndex = Math.max(0, ordered.length - 2);
  for (let i = ordered.length - 1; i >= minIndex; i--) {
    const day = ordered[i];
    if (!day) {
      continue;
    }
    const value = positiveFinite(read(day));
    if (value !== undefined) {
      return { day, index: i, value };
    }
  }
  return null;
}

/**
 * Evaluates daily autonomic readiness from a trailing HealthKit or Athletic Standard window.
 * Keeps RMSSD vs SDNN and per-source RHR baselines separate so multi-device records never skew Z-scores.
 * Falls back to yesterday's vital when today's day bucket exists (e.g. steps only) before morning Watch sync.
 */
export function assessDailyReadiness(vitals: ReadonlyArray<RecentVitalDay>): ReadinessAssessment {
  const ordered = vitals.toSorted((a, b) => a.date.localeCompare(b.date));
  if (ordered.length === 0) {
    return {
      level: 'green',
      label: 'Ready (no vitals yet)',
      rationale: 'Connect Apple Health or set resting HR in Settings for HRV-guided readiness.',
      hasVitals: false,
    };
  }

  const hrvHit = findLatestMetricDay(ordered, (d) => d.hrvMs);
  const rhrHit = findLatestMetricDay(ordered, (d) => d.restingHrBpm);
  const sleepHit = findLatestMetricDay(ordered, (d) => d.sleepHours);

  const latestHrv = hrvHit?.value;
  const latestRhr = rhrHit?.value;
  const latestSleep = sleepHit?.value;

  const { hrvBaselineMs, hrvZScore } =
    hrvHit === null
      ? {}
      : computeHrvStats(hrvHit.day, hrvHit.value, ordered.slice(0, hrvHit.index).slice(-7));
  const { rhrBaselineBpm, rhrDeltaBpm } =
    rhrHit === null
      ? {}
      : computeRhrStats(rhrHit.day, rhrHit.value, ordered.slice(0, rhrHit.index).slice(-7));

  const level = resolveReadinessLevel(hrvZScore, rhrDeltaBpm, latestSleep);
  const copy = buildReadinessCopy(level, latestHrv, hrvBaselineMs, rhrDeltaBpm, latestSleep);
  const hasVitals = latestHrv !== undefined || latestRhr !== undefined || latestSleep !== undefined;

  return {
    level,
    label: copy.label,
    rationale: copy.rationale,
    hasVitals,
    ...(latestHrv === undefined ? {} : { hrvMs: Math.round(latestHrv) }),
    ...(hrvBaselineMs === undefined ? {} : { hrvBaselineMs }),
    ...(hrvZScore === undefined ? {} : { hrvZScore }),
    ...(latestRhr === undefined ? {} : { restingHrBpm: Math.round(latestRhr) }),
    ...(rhrBaselineBpm === undefined ? {} : { rhrBaselineBpm }),
    ...(rhrDeltaBpm === undefined ? {} : { rhrDeltaBpm }),
    ...(latestSleep === undefined ? {} : { sleepHours: latestSleep }),
  };
}

/** Maps a ride segment effort & class style to a specific Karvonen HR zone number. */
export function zoneForRideSegment(
  segmentType: string,
  effort: RideEffort,
  rideStyle: RideClassStyle,
): HeartRateZoneNumber {
  if (segmentType === 'warm_up' || segmentType === 'cool_down' || segmentType === 'recovery') {
    return 1;
  }
  if (rideStyle === 'recovery') {
    return 1;
  }
  if (rideStyle === 'zone2_base' || rideStyle === 'endurance') {
    return 2;
  }
  if (effort === 'all_out') {
    return 5;
  }
  if (effort === 'hard') {
    return rideStyle === 'vo2_4x4' ? 5 : 4;
  }
  if (effort === 'moderate') {
    return 3;
  }
  return 2;
}
