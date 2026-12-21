import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as HeartRateTypes from '@repo/workout/types/heart-rate';
import * as StreakMath from '@repo/workout/types/streak-math';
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
  error: Schema.optional(Schema.String),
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
  hrvMs: Schema.optional(Schema.Number),
  peakHrBpm: Schema.optional(Schema.Number),
  vo2Max: Schema.optional(Schema.Number),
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

function formatLinkNotice(status: HealthBridge.HealthAuthStatus): string {
  if (status.authorized) {
    return 'Apple Health linked. Personal metrics synced.';
  }
  if (status.status === 'sharingDenied') {
    return 'Apple Health permissions were declined in iOS Health settings.';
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

async function readCurrentDays(
  status: HealthBridge.HealthAuthStatus,
): Promise<HealthBridge.HealthDaySummary[]> {
  return status.authorized ? [...(await HealthBridge.readHealthDailyWindow(7))] : [];
}

async function runLinkAction(goals: PersonalGoals): Promise<HealthProfileResult> {
  if (!HealthBridge.hasHealthKitBridge()) {
    return {
      status: HealthBridge.readHealthStatus(),
      days: [],
      goals,
      notice: 'Apple Health linking is available on iPhone.',
    };
  }
  const status = await HealthBridge.requestHealthAuthorization();
  const days = await readCurrentDays(status);
  return { status, days, goals, notice: formatLinkNotice(status) };
}

async function runSyncAction(
  pool: Client.SyncClient,
  goals: PersonalGoals,
  targetDate: string,
): Promise<HealthProfileResult> {
  const status = HealthBridge.readHealthStatus();
  const days = await readCurrentDays(status);
  if (!status.authorized) {
    return { status, days, goals, notice: 'Link Apple Health first to pull personal metrics.' };
  }
  const todayMetrics = days.find((entry) => entry.date === targetDate) ?? days.at(-1);
  const hitGoal =
    todayMetrics !== undefined &&
    ((todayMetrics.steps ?? 0) >= goals.dailyStepsGoal ||
      (todayMetrics.activeKcal ?? 0) >= goals.dailyActiveKcalGoal);
  if (hitGoal && targetDate.length > 0) {
    recordActiveDay(pool, targetDate);
    return {
      status,
      days,
      goals,
      notice: 'Apple Health synced and today counted toward your streak.',
    };
  }
  return { status, days, goals, notice: 'Apple Health metrics refreshed.' };
}

async function runHealthAction(
  pool: Client.SyncClient,
  args: {
    readonly action: 'load' | 'link' | 'sync' | 'save-goals' | 'log-weight';
    readonly date?: string | undefined;
    readonly goals?: PersonalGoals | undefined;
    readonly weightLb?: number | undefined;
  },
): Promise<HealthProfileResult> {
  if (args.action === 'save-goals' && args.goals !== undefined) {
    const saved = HealthBridge.savePersonalGoals(args.goals);
    const status = HealthBridge.readHealthStatus();
    return { status, days: await readCurrentDays(status), goals: saved, notice: null };
  }
  if (args.action === 'log-weight' && args.weightLb !== undefined) {
    const base = args.goals ?? HealthBridge.readSavedPersonalGoals();
    const goals = HealthBridge.savePersonalGoals({
      ...base,
      manualWeightLb: args.weightLb,
      manualWeightDate: args.date ?? null,
    });
    const status = HealthBridge.readHealthStatus();
    const exported = status.authorized
      ? await HealthBridge.writeHealthWeightLb(args.weightLb)
      : false;
    return {
      status,
      days: await readCurrentDays(status),
      goals,
      notice: exported
        ? 'Weight logged and saved to Apple Health.'
        : 'Weight logged to your personal metrics.',
    };
  }
  const goals = HealthBridge.readSavedPersonalGoals();
  if (args.action === 'link') {
    return runLinkAction(goals);
  }
  if (args.action === 'load') {
    const status = HealthBridge.readHealthStatus();
    return { status, days: await readCurrentDays(status), goals, notice: null };
  }
  return runSyncAction(pool, goals, args.date ?? '');
}

export class HealthProfileCommand extends Command.Service<HealthProfileCommand>()(
  'workout/HealthProfileCommand',
  {
    args: {
      action: Schema.Literals(['load', 'link', 'sync', 'save-goals', 'log-weight']),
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
