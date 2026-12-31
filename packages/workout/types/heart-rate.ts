import { Schema } from 'effect';

export const HeartRateZoneNumberSchema = Schema.Literals([1, 2, 3, 4, 5]);
export type HeartRateZoneNumber = typeof HeartRateZoneNumberSchema.Type;

export const HeartRateSplitModelSchema = Schema.Literals([
  'hybrid',
  'cardio_first',
  'strength_first',
]);
export type HeartRateSplitModel = typeof HeartRateSplitModelSchema.Type;

export const ReadinessLevelSchema = Schema.Literals(['green', 'amber', 'red']);
export type ReadinessLevel = typeof ReadinessLevelSchema.Type;

export const HeartRateProfileSchema = Schema.Struct({
  ageYears: Schema.Int,
  restingHrBpm: Schema.Int,
  maxHrBpm: Schema.Int,
  maxHrSource: Schema.Literals(['manual', 'observed', 'tanaka']),
  restingHrSource: Schema.Literals(['healthkit', 'manual', 'default']),
  splitModel: HeartRateSplitModelSchema,
  autoAdapt: Schema.Boolean,
});
export type HeartRateProfile = typeof HeartRateProfileSchema.Type;

export const HeartRateZoneBandSchema = Schema.Struct({
  zone: HeartRateZoneNumberSchema,
  name: Schema.String,
  shortLabel: Schema.String,
  pctLow: Schema.Number,
  pctHigh: Schema.Number,
  minBpm: Schema.Int,
  maxBpm: Schema.Int,
  purpose: Schema.String,
});
export type HeartRateZoneBand = typeof HeartRateZoneBandSchema.Type;

export const ReadinessAssessmentSchema = Schema.Struct({
  level: ReadinessLevelSchema,
  label: Schema.String,
  rationale: Schema.String,
  hasVitals: Schema.Boolean,
  hrvMs: Schema.optional(Schema.Number),
  hrvBaselineMs: Schema.optional(Schema.Number),
  hrvZScore: Schema.optional(Schema.Number),
  restingHrBpm: Schema.optional(Schema.Number),
  rhrBaselineBpm: Schema.optional(Schema.Number),
  rhrDeltaBpm: Schema.optional(Schema.Number),
  sleepHours: Schema.optional(Schema.Number),
});
export type ReadinessAssessment = typeof ReadinessAssessmentSchema.Type;

export const WeeklyZoneBudgetSchema = Schema.Struct({
  easyMinutes: Schema.Int,
  moderateMinutes: Schema.Int,
  hardMinutes: Schema.Int,
  totalMinutes: Schema.Int,
  easyPct: Schema.Int,
  hardPct: Schema.Int,
  targetEasyPct: Schema.Int,
  zone2Sessions: Schema.Int,
  hardCardioSessions: Schema.Int,
  strengthSessions: Schema.Int,
  recoverySessions: Schema.Int,
  summary: Schema.String,
});
export type WeeklyZoneBudget = typeof WeeklyZoneBudgetSchema.Type;

export const SessionHeartRatePrescriptionSchema = Schema.Struct({
  targetZone: HeartRateZoneNumberSchema,
  zoneName: Schema.String,
  minBpm: Schema.Int,
  maxBpm: Schema.Int,
  readiness: ReadinessLevelSchema,
  rationale: Schema.String,
  recoveryRestCeilingBpm: Schema.optional(Schema.Int),
});
export type SessionHeartRatePrescription = typeof SessionHeartRatePrescriptionSchema.Type;

export const HrvStatisticSchema = Schema.Literals(['rmssd', 'sdnn']);
export type HrvStatistic = typeof HrvStatisticSchema.Type;

export const RecentVitalDaySchema = Schema.Struct({
  date: Schema.String,
  restingHrBpm: Schema.optional(Schema.Number),
  rhrSourceId: Schema.optional(Schema.String),
  hrvMs: Schema.optional(Schema.Number),
  hrvStatistic: Schema.optional(HrvStatisticSchema),
  hrvSourceId: Schema.optional(Schema.String),
  sleepHours: Schema.optional(Schema.Number),
  peakHrBpm: Schema.optional(Schema.Number),
});
export type RecentVitalDay = typeof RecentVitalDaySchema.Type;

export const HeartRateProfileInputSchema = Schema.Struct({
  ageYears: Schema.optional(Schema.Number),
  restingHrBpm: Schema.optional(Schema.NullOr(Schema.Number)),
  maxHrBpm: Schema.optional(Schema.NullOr(Schema.Number)),
  splitModel: Schema.optional(HeartRateSplitModelSchema),
  autoAdapt: Schema.optional(Schema.Boolean),
  scheduledWeekdays: Schema.optional(Schema.Array(Schema.Int)),
});
export type HeartRateProfileInput = typeof HeartRateProfileInputSchema.Type;
