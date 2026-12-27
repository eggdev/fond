import * as CmdHealthProfile from '@features/workout/model/cmd-health-profile';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as AthImport from '@repo/workout/types/ath-import';
import type { ParsedAthImportSuccess } from '@repo/workout/types/ath-import';
import * as AthPackage from '@repo/workout/types/ath-package';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as AthIo from '@repo/workout/ui/ath-io';
import * as AthVitalsStorage from '@repo/workout/ui/ath-vitals-storage';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import type { Layer } from 'effect';
import { Clock, Effect, Option, Schema } from 'effect';
import { Command } from 'effect/ui';

export const AthUiStateSchema = Schema.Struct({
  busy: Schema.Boolean,
  importOpen: Schema.Boolean,
  importDraft: Schema.String,
  importError: Schema.NullOr(Schema.String),
});
export type AthUiState = typeof AthUiStateSchema.Type;

export const INITIAL_ATH_UI_STATE: AthUiState = {
  busy: false,
  importOpen: false,
  importDraft: '',
  importError: null,
};

export const AthPackageActionResultSchema = Schema.Struct({
  ok: Schema.Boolean,
  cancelled: Schema.Boolean,
  days: Schema.Array(CmdHealthProfile.HealthDaySummarySchema),
  goals: CmdHealthProfile.PersonalGoalsSchema,
  notice: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
});
export type AthPackageActionResult = typeof AthPackageActionResultSchema.Type;

type ContextServiceOfAthIo = AthIo.AthPackageIo['Service'];

function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function summarizeImport(
  addedSessions: number,
  addedPlans: number,
  vitalDays: number,
  checkedByWasm: boolean,
): string {
  const parts: string[] = [];
  if (addedSessions > 0) {
    parts.push(formatCount(addedSessions, 'workout'));
  }
  if (addedPlans > 0) {
    parts.push(formatCount(addedPlans, 'planned session'));
  }
  if (vitalDays > 0) {
    parts.push(formatCount(vitalDays, 'vital day'));
  }
  const suffix = checkedByWasm ? ' (verified by ATH core).' : '.';
  if (parts.length === 0) {
    return `Athletic Standard package checked: records already in Fond${suffix}`;
  }
  return `Imported ${parts.join(', ')} from Athletic Standard${suffix}`;
}

async function readCurrentMergedDays(): Promise<HealthBridge.HealthDaySummary[]> {
  const athDays = AthVitalsStorage.readImportedAthVitals();
  const status = await HealthBridge.readHealthStatusAsync();
  const hkDays =
    status.available && (status.authorized || status.requested === true)
      ? await HealthBridge.readHealthDailyWindow(14)
      : [];
  return AthVitalsStorage.mergeHealthAndAthDays(hkDays, athDays);
}

function applyImportedRecordsToPool(
  pool: Client.SyncClient,
  parsed: ParsedAthImportSuccess,
): { readonly addedSessions: number; readonly addedPlans: number } {
  const snapshot = Queries.readPoolSnapshot(pool);
  const existingSessionIds = new Set(snapshot.sessions.map((s) => s.id));
  const existingQueuedIds = new Set(snapshot.queuedWorkouts.map((q) => q.id));
  const streakId = snapshot.streak?.id ?? `streak-${snapshot.userId}`;

  let addedSessions = 0;
  for (const session of parsed.sessions) {
    if (existingSessionIds.has(session.id)) {
      continue;
    }
    const queuedId = `ath-completed-${session.athRecordId}`;
    pool.run(Contract.completeWorkout, {
      queuedWorkoutId: queuedId,
      sessionId: session.id,
      streakId,
      userId: snapshot.userId,
      date: session.date,
      archetype: session.archetype,
      title: session.title,
      durationMinutes: session.durationMinutes,
      shortened: session.shortened,
      planJson: session.planJson,
      exportedToHealth: false,
      isScheduledDay: Helpers.isScheduledDate(session.date, snapshot.streak),
    });
    existingSessionIds.add(session.id);
    existingQueuedIds.add(queuedId);
    addedSessions += 1;
  }

  let addedPlans = 0;
  for (const plan of parsed.plannedWorkouts) {
    if (existingQueuedIds.has(plan.id) || plan.status === 'completed') {
      continue;
    }
    const existingForDate = snapshot.queuedWorkouts.find((q) => q.date === plan.date);
    if (existingForDate?.status === 'active') {
      continue;
    }
    pool.run(Contract.saveQueuedWorkout, {
      id: plan.id,
      userId: snapshot.userId,
      date: plan.date,
      archetype: plan.archetype,
      title: plan.title,
      durationMinutes: plan.durationMinutes,
      status: plan.status,
      shortened: plan.shortened,
      planJson: plan.planJson,
      constraintsJson: plan.constraintsJson,
    });
    existingQueuedIds.add(plan.id);
    addedPlans += 1;
  }

  return { addedSessions, addedPlans };
}

function mergeImportedGoals(
  currentGoals: HealthBridge.PersonalGoals,
  parsed: ParsedAthImportSuccess,
  todayDate: string,
): HealthBridge.PersonalGoals {
  const refYear = Number((todayDate || '2026-12-26').slice(0, 4)) || 2026;
  const nextAge =
    parsed.birthYear === null
      ? currentGoals.ageYears
      : Math.max(16, Math.min(95, refYear - parsed.birthYear));
  const shouldUpdateWeight =
    parsed.latestWeightLb !== null &&
    (currentGoals.manualWeightDate === null ||
      (parsed.latestWeightDate !== null &&
        parsed.latestWeightDate >= currentGoals.manualWeightDate));

  return HealthBridge.savePersonalGoals({
    ...currentGoals,
    ageYears: nextAge,
    ...(parsed.maxHrBpm !== null && currentGoals.manualMaxHrBpm === null
      ? { manualMaxHrBpm: parsed.maxHrBpm }
      : {}),
    ...(shouldUpdateWeight
      ? {
          manualWeightLb: parsed.latestWeightLb,
          manualWeightDate: parsed.latestWeightDate,
        }
      : {}),
  });
}

function executeExport(
  pool: Client.SyncClient,
  ioOpt: Option.Option<ContextServiceOfAthIo>,
  todayDate: string,
  nowMs: number,
): Effect.Effect<AthPackageActionResult> {
  return Effect.gen(function* () {
    const snapshot = Queries.readPoolSnapshot(pool);
    const goals = HealthBridge.readSavedPersonalGoals();
    const days = yield* Effect.promise(() => readCurrentMergedDays());
    const hrProfile = HeartRate.resolveHeartRateProfile(
      {
        ageYears: goals.ageYears,
        restingHrBpm: goals.manualRestingHrBpm,
        maxHrBpm: goals.manualMaxHrBpm,
        splitModel: goals.hrSplitModel,
        autoAdapt: goals.hrAutoAdapt,
      },
      days,
    );

    const built = AthPackage.buildAthPackage({
      userId: snapshot.userId || 'athlete',
      exportedAtMs: nowMs,
      todayDate: todayDate || Helpers.dateKeyFromMillis(nowMs),
      weightUnit: goals.weightUnit,
      hrProfile,
      sessions: snapshot.sessions,
      queuedWorkouts: snapshot.queuedWorkouts,
      healthDays: days,
    });

    let checkedByWasm = false;
    if (Option.isSome(ioOpt)) {
      const {
        checkedByWasm: wasChecked,
        valid,
        issues,
      } = yield* ioOpt.value.validateWithWasm(built.athleteJsonText);
      checkedByWasm = wasChecked;
      if (!valid) {
        return {
          ok: false,
          cancelled: false,
          days,
          goals,
          notice: null,
          error: `Could not verify package (${issues[0] ?? 'schema mismatch'}). Check your records and try again.`,
        };
      }
    }

    const delivery: 'downloaded' | 'shared' | 'copied' = Option.isSome(ioOpt)
      ? yield* ioOpt.value.saveExportPackage({
          zipFileName: built.zipFileName,
          zipBytes: built.zipBytes,
          bundleJsonText: built.bundleJsonText,
        })
      : 'copied';

    const verb =
      delivery === 'downloaded'
        ? 'Downloaded Athletic Standard 3.2.0 package'
        : 'Copied Athletic Standard 3.2.0 package to clipboard';
    const verifiedNote = checkedByWasm ? ' (verified by ATH core).' : '.';
    return {
      ok: true,
      cancelled: false,
      days,
      goals,
      notice: `${verb} with ${formatCount(built.recordCount, 'record')}${verifiedNote}`,
      error: null,
    };
  });
}

function countNewOrUpdatedVitalDays(
  existingDays: ReadonlyArray<HealthBridge.HealthDaySummary>,
  incomingDays: ReadonlyArray<HealthBridge.HealthDaySummary>,
): number {
  const existingByDate = new Map(existingDays.map((d) => [d.date, JSON.stringify(d)]));
  let changed = 0;
  for (const incoming of incomingDays) {
    const clean = HealthBridge.normalizeHealthDaySummary(incoming);
    if (clean !== undefined && existingByDate.get(clean.date) !== JSON.stringify(clean)) {
      changed += 1;
    }
  }
  return changed;
}

function executeImport(
  pool: Client.SyncClient,
  ioOpt: Option.Option<ContextServiceOfAthIo>,
  rawPayload: string | Uint8Array,
  todayDate: string,
): Effect.Effect<AthPackageActionResult> {
  return Effect.gen(function* () {
    const currentGoals = HealthBridge.readSavedPersonalGoals();
    const currentDays = yield* Effect.promise(() => readCurrentMergedDays());
    const parsed = yield* Effect.promise(() => AthImport.parseAthPackageImport(rawPayload));
    if (!parsed.ok) {
      return {
        ok: false,
        cancelled: false,
        days: currentDays,
        goals: currentGoals,
        notice: null,
        error: parsed.message,
      };
    }

    let checkedByWasm = false;
    if (Option.isSome(ioOpt)) {
      const {
        checkedByWasm: wasChecked,
        valid,
        issues,
      } = yield* ioOpt.value.validateWithWasm(parsed.athleteJsonText);
      checkedByWasm = wasChecked;
      if (!valid) {
        return {
          ok: false,
          cancelled: false,
          days: currentDays,
          goals: currentGoals,
          notice: null,
          error: `Invalid Athletic Standard package (${issues[0] ?? 'schema mismatch'}). Check the file with ath check and try again.`,
        };
      }
    }

    const { addedSessions, addedPlans } = applyImportedRecordsToPool(pool, parsed);
    const priorAthDays = AthVitalsStorage.readImportedAthVitals();
    const changedVitalDays = countNewOrUpdatedVitalDays(priorAthDays, parsed.healthDays);
    if (changedVitalDays > 0) {
      AthVitalsStorage.saveImportedAthVitals(parsed.healthDays);
    }
    const updatedGoals = mergeImportedGoals(currentGoals, parsed, todayDate);
    const mergedDays = yield* Effect.promise(() => readCurrentMergedDays());

    return {
      ok: true,
      cancelled: false,
      days: mergedDays,
      goals: updatedGoals,
      notice: summarizeImport(addedSessions, addedPlans, changedVitalDays, checkedByWasm),
      error: null,
    };
  });
}

export class AthPackageCommand extends Command.Service<AthPackageCommand>()(
  'workout/AthPackageCommand',
  {
    args: {
      action: Schema.Literals(['export', 'import-file', 'import-text']),
      todayDate: Schema.String,
      rawText: Schema.optional(Schema.String),
    },
    success: AthPackageActionResultSchema,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<AthPackageCommand, never, ClientSync> = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* Client.ClientSync;
      const ioOpt = yield* Effect.serviceOption(AthIo.AthPackageIo);
      return (args) =>
        Effect.gen(function* () {
          const nowMs = yield* Clock.currentTimeMillis;
          if (args.action === 'export') {
            return yield* executeExport(pool, ioOpt, args.todayDate, nowMs);
          }
          if (args.action === 'import-file') {
            if (Option.isNone(ioOpt) || !ioOpt.value.canPickFile) {
              const days = yield* Effect.promise(() => readCurrentMergedDays());
              return {
                ok: false,
                cancelled: false,
                days,
                goals: HealthBridge.readSavedPersonalGoals(),
                notice: null,
                error: 'File picker is unavailable here. Enter your athlete.ath.json text instead.',
              };
            }
            const picked = yield* ioOpt.value.pickImportFile();
            if (picked === null) {
              const days = yield* Effect.promise(() => readCurrentMergedDays());
              return {
                ok: true,
                cancelled: true,
                days,
                goals: HealthBridge.readSavedPersonalGoals(),
                notice: null,
                error: null,
              };
            }
            return yield* executeImport(pool, ioOpt, picked.bytes, args.todayDate);
          }
          return yield* executeImport(pool, ioOpt, args.rawText ?? '', args.todayDate);
        });
    }),
  );
}
