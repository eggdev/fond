import * as Messages from '@features/fond/model/fond-messages';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as Bridge from '@repo/fond/ui/health-bridge';
import * as Client from '@repo/sync/ui/client';
import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export const HealthCommandAction = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('sync-health'),
    userId: Schema.String,
    requestAccess: Schema.Boolean,
    days: Schema.Number,
  }),
  Schema.Struct({
    kind: Schema.Literal('write-water'),
    fluidOz: Schema.Number,
    dateIso: Schema.optional(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('write-weight'),
    weightLb: Schema.Number,
    dateIso: Schema.optional(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('write-meal'),
    title: Schema.String,
    kcal: Schema.Number,
    proteinG: Schema.Number,
    carbsG: Schema.Number,
    fatG: Schema.Number,
  }),
  Schema.Struct({
    kind: Schema.Literal('write-workout'),
    title: Schema.String,
    durationMinutes: Schema.Number,
    activeKcal: Schema.optional(Schema.Number),
    completedAtIso: Schema.optional(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('apply-appearance'),
    mode: Messages.AppearanceModeSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal('save-weight-unit'),
    unit: Messages.WeightUnitSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal('share-invite'),
    inviteCode: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('copy-calendar'),
    url: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('finish-workout'),
    userId: Schema.String,
    date: Schema.String,
    programId: Schema.String,
    dayKey: Schema.String,
    title: Schema.String,
    durationMinutes: Schema.Number,
    activeKcal: Schema.NullOr(Schema.Number),
    setsJson: Schema.String,
    exportToHealth: Schema.Boolean,
    vitals: Schema.Struct({
      id: Schema.String,
      userId: Schema.String,
      date: Schema.String,
      weightLb: Schema.NullOr(Schema.Number),
      bodyFatPct: Schema.NullOr(Schema.Number),
      steps: Schema.NullOr(Schema.Number),
      activeKcal: Schema.NullOr(Schema.Number),
      restingKcal: Schema.NullOr(Schema.Number),
      sleepHours: Schema.NullOr(Schema.Number),
      waterOz: Schema.NullOr(Schema.Number),
      restingHrBpm: Schema.NullOr(Schema.Number),
      hrvMs: Schema.NullOr(Schema.Number),
      creatineDone: Schema.Boolean,
      workoutDone: Schema.Boolean,
      zone2Done: Schema.Boolean,
      source: Messages.VitalsSourceSchema,
      healthSyncedAt: Schema.NullOr(Schema.String),
    }),
  }),
]);

type PoolHandle = Effect.Success<typeof Client.ClientSync>;

function existingVitalsFor(
  pool: PoolHandle,
  userId: string,
  date: string,
): PersonalContract.PersonalDailyVitals | undefined {
  const id = `vitals:${userId}:${date}`;
  const byId = pool.get(PersonalContract.personalDailyVitalsRecord, id);
  if (byId !== undefined) {
    return byId;
  }
  const ids = pool.ids(
    PersonalContract.personalDailyVitalsRecord,
    { by: 'date', direction: 'desc' },
    { field: 'userId', equals: userId },
  );
  for (const rowId of ids) {
    const row = pool.get(PersonalContract.personalDailyVitalsRecord, rowId);
    if (row?.date === date) {
      return row;
    }
  }
  return undefined;
}

const HEALTH_METRIC_KEYS = [
  'weightLb',
  'bodyFatPct',
  'steps',
  'activeKcal',
  'restingKcal',
  'sleepHours',
  'waterOz',
  'restingHrBpm',
  'hrvMs',
] as const;

function hasAnyHealthMetric(day: Bridge.HealthDaySummary): boolean {
  return HEALTH_METRIC_KEYS.some((key) => day[key] !== undefined);
}

function mergeMetric<T>(next: T | undefined, prev: T | null | undefined): T | null {
  return next === undefined ? (prev ?? null) : next;
}

function mergeDayVitals(
  pool: PoolHandle,
  userId: string,
  day: Bridge.HealthDaySummary,
  syncedAt: string,
): boolean {
  if (!hasAnyHealthMetric(day)) {
    return false;
  }
  const current = existingVitalsFor(pool, userId, day.date);
  const id = current?.id ?? `vitals:${userId}:${day.date}`;
  pool.run(PersonalContract.savePersonalVitals, {
    id,
    userId,
    date: day.date,
    weightLb: mergeMetric(day.weightLb, current?.weightLb),
    bodyFatPct: mergeMetric(day.bodyFatPct, current?.bodyFatPct),
    steps: mergeMetric(day.steps, current?.steps),
    activeKcal: mergeMetric(day.activeKcal, current?.activeKcal),
    restingKcal: mergeMetric(day.restingKcal, current?.restingKcal),
    sleepHours: mergeMetric(day.sleepHours, current?.sleepHours),
    waterOz: mergeMetric(day.waterOz, current?.waterOz),
    restingHrBpm: mergeMetric(day.restingHrBpm, current?.restingHrBpm),
    hrvMs: mergeMetric(day.hrvMs, current?.hrvMs),
    creatineDone: current?.creatineDone ?? false,
    workoutDone: current?.workoutDone ?? false,
    zone2Done: current?.zone2Done ?? false,
    source: 'healthkit',
    healthSyncedAt: syncedAt,
  });
  return true;
}

function formatShareOutcomeMessage(outcome: Bridge.ShareTextOutcome): string {
  if (outcome === 'shared') {
    return 'Invite opened in Share Sheet.';
  }
  if (outcome === 'copied') {
    return 'Invite copied to clipboard.';
  }
  return 'Copy the invite code above to share it.';
}

function formatCalendarCopyMessage(outcome: Bridge.ShareTextOutcome): string {
  if (outcome === 'shared') {
    return 'Shared calendar feed link.';
  }
  return outcome === 'copied'
    ? 'Calendar feed URL copied to clipboard.'
    : 'Copy the calendar URL to subscribe in Apple or Google Calendar.';
}

async function runSyncHealth(
  pool: PoolHandle,
  input: {
    readonly userId: string;
    readonly requestAccess: boolean;
    readonly days: number;
    readonly syncedAt: string;
  },
) {
  const status = input.requestAccess
    ? await Bridge.requestHealthAuthorization()
    : Bridge.readHealthStatus();
  if (!status.available) {
    return Messages.FondMessage.HealthSyncFinished({
      available: false,
      authorized: false,
      status: status.status,
      syncedDays: 0,
      error: input.requestAccess
        ? 'Apple Health is unavailable here. Try syncing from your iPhone.'
        : null,
    });
  }
  if (!status.authorized) {
    return Messages.FondMessage.HealthSyncFinished({
      available: true,
      authorized: false,
      status: status.status,
      syncedDays: 0,
      error:
        status.error ??
        (input.requestAccess
          ? 'Apple Health permission is off. Check Settings and try again.'
          : null),
    });
  }
  const windowDays = await Bridge.readHealthDailyWindow(input.days);
  let syncedDays = 0;
  if (input.userId) {
    for (const day of windowDays) {
      if (mergeDayVitals(pool, input.userId, day, input.syncedAt)) {
        syncedDays += 1;
      }
    }
  }
  return Messages.FondMessage.HealthSyncFinished({
    available: true,
    authorized: true,
    status: status.status,
    syncedDays,
    error: null,
  });
}

/** Runs native Apple HealthKit queries, preference persistence, and invite sharing. */
export class RunHealthAction extends Command.Service<RunHealthAction>()('fond/RunHealthAction', {
  args: { action: HealthCommandAction },
  success: Messages.FondMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ action }) =>
          Effect.gen(function* () {
            if (action.kind === 'apply-appearance') {
              Bridge.applyAppearance(action.mode);
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            if (action.kind === 'save-weight-unit') {
              Bridge.saveWeightUnit(action.unit);
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            if (action.kind === 'write-water') {
              yield* Effect.promise(() =>
                Bridge.writeHealthWaterOz(action.fluidOz, action.dateIso),
              );
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            if (action.kind === 'write-weight') {
              yield* Effect.promise(() =>
                Bridge.writeHealthWeightLb(action.weightLb, action.dateIso),
              );
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            if (action.kind === 'write-meal') {
              yield* Effect.promise(() =>
                Bridge.writeHealthMeal({
                  title: action.title,
                  kcal: action.kcal,
                  proteinG: action.proteinG,
                  carbsG: action.carbsG,
                  fatG: action.fatG,
                }),
              );
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            if (action.kind === 'write-workout') {
              yield* Effect.promise(() =>
                Bridge.writeHealthWorkoutSession({
                  title: action.title,
                  durationMinutes: action.durationMinutes,
                  ...(action.activeKcal === undefined ? {} : { activeKcal: action.activeKcal }),
                  ...(action.completedAtIso === undefined
                    ? {}
                    : { completedAtIso: action.completedAtIso }),
                }),
              );
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            if (action.kind === 'share-invite') {
              const outcome = yield* Effect.promise(() =>
                Bridge.shareOrCopyText(
                  `Join our Fond kitchen & training space: ${action.inviteCode}`,
                ),
              );
              return Messages.FondMessage.ShareInviteFinished({
                message: formatShareOutcomeMessage(outcome),
              });
            }
            if (action.kind === 'copy-calendar') {
              const outcome = yield* Effect.promise(() => Bridge.shareOrCopyText(action.url));
              return Messages.FondMessage.CopyCalendarFinished({
                message: formatCalendarCopyMessage(outcome),
              });
            }
            if (action.kind === 'finish-workout') {
              const nowMs = yield* Clock.currentTimeMillis;
              const completedAt = new Date(nowMs).toISOString();
              pool.run(PersonalContract.logPersonalWorkout, {
                userId: action.userId,
                date: action.date,
                programId: action.programId,
                dayKey: action.dayKey,
                title: action.title,
                durationMinutes: action.durationMinutes,
                activeKcal: action.activeKcal,
                setsJson: action.setsJson,
                completedAt,
                exportedToHealth: action.exportToHealth,
              });
              pool.run(PersonalContract.savePersonalVitals, action.vitals);
              if (action.exportToHealth) {
                yield* Effect.promise(() =>
                  Bridge.writeHealthWorkoutSession({
                    title: action.title,
                    durationMinutes: action.durationMinutes,
                    ...(action.activeKcal === null ? {} : { activeKcal: action.activeKcal }),
                    completedAtIso: completedAt,
                  }),
                );
              }
              return Messages.FondMessage.HealthPreferencesApplied();
            }
            const nowMs = yield* Clock.currentTimeMillis;
            const syncedAt = new Date(nowMs).toISOString();
            return yield* Effect.promise(() => runSyncHealth(pool, { ...action, syncedAt }));
          }),
    ),
  );
}
