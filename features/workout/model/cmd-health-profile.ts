import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as HeartRateTypes from '@repo/workout/types/heart-rate';
import * as StreakMath from '@repo/workout/types/streak-math';
import * as AthVitalsStorage from '@repo/workout/ui/ath-vitals-storage';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import type { Layer } from 'effect';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export const HealthPermissionStateSchema = Schema.Literals([
  'unavailable',
  'notDetermined',
  'sharingAuthorized',
  'sharingDenied',
]);

export const HealthAuthStatusSchema = Schema.Struct({
  available: Schema.Boolean,
  authorized: Schema.Boolean,
  status: HealthPermissionStateSchema,
  requested: Schema.optional(Schema.Boolean),
  canWriteWorkouts: Schema.optional(Schema.Boolean),
  canWriteWeight: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  error: Schema.optional(Schema.String),
});

export const ExternalHealthActivityTypeSchema = Schema.Literals([
  'cycling',
  'running',
  'hiit',
  'strength',
  'pilates',
  'mobility',
  'other',
]);

export const ExternalHealthWorkoutSchema = Schema.Struct({
  activityType: ExternalHealthActivityTypeSchema,
  durationMinutes: Schema.Number,
  activeKcal: Schema.optional(Schema.Number),
  completedAt: Schema.optional(Schema.String),
  isFondExport: Schema.optional(Schema.Boolean),
});

export const HealthDaySummarySchema = Schema.Struct({
  date: Schema.String,
  weightLb: Schema.optional(Schema.Number),
  bodyFatPct: Schema.optional(Schema.Number),
  steps: Schema.optional(Schema.Number),
  activeKcal: Schema.optional(Schema.Number),
  restingKcal: Schema.optional(Schema.Number),
  sleepHours: Schema.optional(Schema.Number),
  waterOz: Schema.optional(Schema.Number),
  restingHrBpm: Schema.optional(Schema.Number),
  rhrSourceId: Schema.optional(Schema.String),
  hrvMs: Schema.optional(Schema.Number),
  hrvStatistic: Schema.optional(HeartRateTypes.HrvStatisticSchema),
  hrvSourceId: Schema.optional(Schema.String),
  peakHrBpm: Schema.optional(Schema.Number),
  vo2Max: Schema.optional(Schema.Number),
  workoutMinutes: Schema.optional(Schema.Number),
  workouts: Schema.optional(Schema.Array(ExternalHealthWorkoutSchema)),
});

export const PersonalGoalsSchema = Schema.Struct({
  targetSessionMinutes: Schema.Int,
  dailyStepsGoal: Schema.Int,
  dailyActiveKcalGoal: Schema.Int,
  targetWeightLb: Schema.NullOr(Schema.Number),
  weightUnit: Schema.Literals(['lb', 'kg']),
  autoExportWorkouts: Schema.Boolean,
  manualWeightLb: Schema.NullOr(Schema.Number),
  manualWeightDate: Schema.NullOr(Schema.String),
  ageYears: Schema.Int,
  manualRestingHrBpm: Schema.NullOr(Schema.Int),
  manualMaxHrBpm: Schema.NullOr(Schema.Int),
  hrSplitModel: HeartRateTypes.HeartRateSplitModelSchema,
  hrAutoAdapt: Schema.Boolean,
});

export const HealthProfileResultSchema = Schema.Struct({
  status: HealthAuthStatusSchema,
  days: Schema.Array(HealthDaySummarySchema),
  goals: PersonalGoalsSchema,
  notice: Schema.NullOr(Schema.String),
});

type HealthProfileResult = typeof HealthProfileResultSchema.Type;
type PersonalGoals = typeof PersonalGoalsSchema.Type;

const HEALTH_WINDOW_DAYS = 14;
const ACTIVE_WORKOUT_MINUTES_THRESHOLD = 15;

function canQueryHealthKit(status: HealthBridge.HealthAuthStatus): boolean {
  return status.available && (status.authorized || status.requested === true);
}

function formatLinkNotice(
  status: HealthBridge.HealthAuthStatus,
  days: ReadonlyArray<HealthBridge.HealthDaySummary>,
): string {
  if (status.error !== undefined && status.error.length > 0) {
    return `Apple Health error: ${status.error}`;
  }
  if (status.authorized && status.readOnly === true) {
    return 'Apple Health linked (read-only). Enable Workouts write in iOS Health settings to auto-export sessions.';
  }
  if (status.authorized) {
    return HealthBridge.hasHealthMetrics(days)
      ? 'Apple Health linked. Personal metrics synced.'
      : 'Apple Health linked. Metrics will appear once recorded in Apple Health.';
  }
  if (status.status === 'sharingDenied') {
    return 'No Apple Health permissions granted. Open iOS Settings → Health → Data Access & Devices → Fond to enable access.';
  }
  if (status.available) {
    return 'Apple Health permission was not completed. Tap Link Apple Health to try again.';
  }
  return 'Apple Health is unavailable on this device.';
}

function recordActiveDay(pool: Client.SyncClient, date: string): void {
  const snapshot = Queries.readPoolSnapshot(pool);
  const { streak } = snapshot;
  pool.run(Contract.saveStreak, {
    id: streak?.id ?? `streak-${snapshot.userId}`,
    userId: snapshot.userId,
    consecutiveScheduledCount: streak?.consecutiveScheduledCount ?? 0,
    earnedShortenTokens: streak?.earnedShortenTokens ?? 0,
    totalCompleted: streak?.totalCompleted ?? 0,
    scheduledWeekdaysJson:
      streak?.scheduledWeekdaysJson ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON,
    lastEvaluatedDate: streak?.lastEvaluatedDate ?? null,
    completedDatesJson: streak?.completedDatesJson ?? '[]',
    action: 'health-active-day',
    actionDate: date,
  });
}

function didHitDailyActivityGoal(
  days: ReadonlyArray<HealthBridge.HealthDaySummary>,
  goals: PersonalGoals,
  targetDate: string,
): boolean {
  if (targetDate.length === 0) {
    return false;
  }
  const todayMetrics = days.find((entry) => entry.date === targetDate);
  if (todayMetrics === undefined) {
    return false;
  }
  return (
    (todayMetrics.steps ?? 0) >= goals.dailyStepsGoal ||
    (todayMetrics.activeKcal ?? 0) >= goals.dailyActiveKcalGoal ||
    (todayMetrics.workoutMinutes ?? 0) >= ACTIVE_WORKOUT_MINUTES_THRESHOLD
  );
}

async function hydrateStatusAndDays(rawStatus: HealthBridge.HealthAuthStatus): Promise<{
  readonly status: HealthBridge.HealthAuthStatus;
  readonly days: HealthBridge.HealthDaySummary[];
}> {
  const athDays = AthVitalsStorage.readImportedAthVitals();
  if (!canQueryHealthKit(rawStatus)) {
    return { status: rawStatus, days: AthVitalsStorage.mergeHealthAndAthDays([], athDays) };
  }
  const hkDays = await HealthBridge.readHealthDailyWindow(HEALTH_WINDOW_DAYS);
  const days = AthVitalsStorage.mergeHealthAndAthDays(hkDays, athDays);
  if (
    !rawStatus.authorized &&
    rawStatus.requested === true &&
    HealthBridge.hasHealthMetrics(hkDays)
  ) {
    return {
      status: {
        ...rawStatus,
        authorized: true,
        status: 'sharingAuthorized',
        readOnly: true,
      },
      days,
    };
  }
  return { status: rawStatus, days };
}

async function runLinkAction(
  pool: Client.SyncClient,
  goals: PersonalGoals,
  targetDate: string,
): Promise<HealthProfileResult> {
  if (!HealthBridge.hasHealthKitBridge()) {
    return {
      status: HealthBridge.readHealthStatus(),
      days: [],
      goals,
      notice: 'Apple Health linking is available on iPhone.',
    };
  }
  const rawStatus = await HealthBridge.requestHealthAuthorization();
  const { status, days } = await hydrateStatusAndDays(rawStatus);
  if (status.authorized && didHitDailyActivityGoal(days, goals, targetDate)) {
    recordActiveDay(pool, targetDate);
  }
  return { status, days, goals, notice: formatLinkNotice(status, days) };
}

async function runSyncAction(
  pool: Client.SyncClient,
  goals: PersonalGoals,
  targetDate: string,
): Promise<HealthProfileResult> {
  const rawStatus = await HealthBridge.readHealthStatusAsync();
  const { status, days } = await hydrateStatusAndDays(rawStatus);
  if (!status.authorized) {
    if (status.status === 'sharingDenied') {
      return {
        status,
        days,
        goals,
        notice:
          'Apple Health access is off. Open iOS Settings → Health → Data Access & Devices → Fond to enable it.',
      };
    }
    return { status, days, goals, notice: 'Link Apple Health first to pull personal metrics.' };
  }
  if (didHitDailyActivityGoal(days, goals, targetDate)) {
    recordActiveDay(pool, targetDate);
    return {
      status,
      days,
      goals,
      notice: 'Apple Health synced and today counted toward your streak.',
    };
  }
  return {
    status,
    days,
    goals,
    notice: HealthBridge.hasHealthMetrics(days)
      ? 'Apple Health metrics refreshed.'
      : 'Apple Health connected. No recent readings found in the last 14 days.',
  };
}

async function runOpenSettingsAction(goals: PersonalGoals): Promise<HealthProfileResult> {
  const opened = await HealthBridge.openHealthSettings();
  const rawStatus = await HealthBridge.readHealthStatusAsync();
  const { status, days } = await hydrateStatusAndDays(rawStatus);
  return {
    status,
    days,
    goals,
    notice: opened
      ? 'Opened iOS Settings. Enable Health access for Fond, then return here and tap Refresh.'
      : 'Open iOS Settings → Health → Data Access & Devices → Fond to grant permissions.',
  };
}

async function runHealthAction(
  pool: Client.SyncClient,
  args: {
    readonly action: 'load' | 'link' | 'sync' | 'save-goals' | 'log-weight' | 'open-settings';
    readonly date?: string | undefined;
    readonly goals?: PersonalGoals | undefined;
    readonly weightLb?: number | undefined;
  },
): Promise<HealthProfileResult> {
  if (args.action === 'save-goals' && args.goals !== undefined) {
    const saved = HealthBridge.savePersonalGoals(args.goals);
    const rawStatus = await HealthBridge.readHealthStatusAsync();
    const { status, days } = await hydrateStatusAndDays(rawStatus);
    return { status, days, goals: saved, notice: null };
  }
  if (args.action === 'log-weight' && args.weightLb !== undefined) {
    const base = args.goals ?? HealthBridge.readSavedPersonalGoals();
    const goals = HealthBridge.savePersonalGoals({
      ...base,
      manualWeightLb: args.weightLb,
      manualWeightDate: args.date ?? null,
    });
    const rawStatus = await HealthBridge.readHealthStatusAsync();
    const canWriteWeight = rawStatus.canWriteWeight ?? rawStatus.authorized;
    const exported = canWriteWeight
      ? await HealthBridge.writeHealthWeightLb(args.weightLb, args.date)
      : false;
    const { status, days } = await hydrateStatusAndDays(rawStatus);
    return {
      status,
      days,
      goals,
      notice: exported
        ? 'Weight logged and saved to Apple Health.'
        : 'Weight logged to your personal metrics.',
    };
  }
  const goals = HealthBridge.readSavedPersonalGoals();
  if (args.action === 'open-settings') {
    return runOpenSettingsAction(goals);
  }
  if (args.action === 'link') {
    return runLinkAction(pool, goals, args.date ?? '');
  }
  if (args.action === 'load') {
    const rawStatus = await HealthBridge.readHealthStatusAsync();
    const { status, days } = await hydrateStatusAndDays(rawStatus);
    if (status.authorized && didHitDailyActivityGoal(days, goals, args.date ?? '')) {
      recordActiveDay(pool, args.date ?? '');
    }
    return { status, days, goals, notice: null };
  }
  return runSyncAction(pool, goals, args.date ?? '');
}

export type WeightSubmissionOutcome =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'goal-only'; readonly goals: PersonalGoals }
  | { readonly kind: 'log-weight'; readonly goals: PersonalGoals; readonly weightLb: number };

export function computeWeightSheetDrafts(
  healthDays: ReadonlyArray<HealthBridge.HealthDaySummary>,
  goals: PersonalGoals,
): { readonly weightInput: string; readonly targetWeightInput: string } {
  const latestHealthWeight = healthDays
    .toReversed()
    .find((day) => day.weightLb !== undefined)?.weightLb;
  const currentLb = latestHealthWeight ?? goals.manualWeightLb;
  const unit = goals.weightUnit;
  return {
    weightInput:
      currentLb === null || currentLb === undefined
        ? ''
        : String(HealthBridge.convertWeightFromLb(currentLb, unit)),
    targetWeightInput:
      goals.targetWeightLb === null
        ? ''
        : String(HealthBridge.convertWeightFromLb(goals.targetWeightLb, unit)),
  };
}

export function resolveWeightSubmission(
  weightInput: string,
  targetWeightInput: string,
  goals: PersonalGoals,
): WeightSubmissionOutcome {
  const unit = goals.weightUnit;
  const weightLb = HealthBridge.parseWeightInputToLb(weightInput, unit);
  const targetLb =
    targetWeightInput.trim().length > 0
      ? HealthBridge.parseWeightInputToLb(targetWeightInput, unit)
      : null;
  if (weightLb === null && weightInput.trim().length > 0) {
    return { kind: 'error', message: `Enter a valid weight in ${unit}.` };
  }
  const nextGoals = { ...goals, targetWeightLb: targetLb };
  if (weightLb === null) {
    return { kind: 'goal-only', goals: nextGoals };
  }
  return { kind: 'log-weight', goals: nextGoals, weightLb };
}

export class HealthProfileCommand extends Command.Service<HealthProfileCommand>()(
  'workout/HealthProfileCommand',
  {
    args: {
      action: Schema.Literals([
        'load',
        'link',
        'sync',
        'save-goals',
        'log-weight',
        'open-settings',
      ]),
      date: Schema.optional(Schema.String),
      goals: Schema.optional(PersonalGoalsSchema),
      weightLb: Schema.optional(Schema.Number),
    },
    success: HealthProfileResultSchema,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<HealthProfileCommand, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (args) => Effect.promise(() => runHealthAction(pool, args)),
    ),
  );
}
