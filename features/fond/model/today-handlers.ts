import type * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType, MealEditorDraft } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import * as TodayClock from '@features/fond/model/today-clock-query';
import * as TodayState from '@features/fond/model/today-state';
import type { DailyCheckin, HouseholdProfile, MealLog } from '@repo/fond/contract/fond';
import type { PersonalDailyVitals, PersonalWorkoutSession } from '@repo/fond/contract/personal';
import * as Bridge from '@repo/fond/ui/health-bridge';
import { Option } from 'effect';
import { AsyncResult } from 'effect/reactivity';

export type VitalsQuerySlice = {
  readonly profiles: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>;
  readonly checkins: AsyncResult.AsyncResult<ReadonlyArray<DailyCheckin>, unknown>;
  readonly mealLogs: AsyncResult.AsyncResult<ReadonlyArray<MealLog>, unknown>;
  readonly personalVitals: AsyncResult.AsyncResult<ReadonlyArray<PersonalDailyVitals>, unknown>;
  readonly personalWorkouts: AsyncResult.AsyncResult<
    ReadonlyArray<PersonalWorkoutSession>,
    unknown
  >;
  readonly clock: AsyncResult.AsyncResult<
    { readonly todayDate: string; readonly weekOf: string },
    unknown
  >;
};

type HabitField = (typeof Messages.FondMessage.cases.ToggledCheckinHabit.Type)['field'];

function pickOverride<T>(override: T | undefined, fallback: T | null): T | null {
  return override === undefined ? fallback : override;
}

function personalHabitPatch(field: HabitField, value: boolean) {
  if (field === 'creatine') {
    return { creatineDone: value };
  }
  if (field === 'workoutDone') {
    return { workoutDone: value };
  }
  return { zone2Done: value };
}

export function readSignedInUserId(model: FondModelType): string | null {
  return Option.isSome(model.accountUser) ? model.accountUser.value.id : null;
}

export function readSelectedDate(model: FondModelType, queries: VitalsQuerySlice): string {
  const { todayDate } = AsyncResult.isSuccess(queries.clock)
    ? queries.clock.value
    : TodayClock.fallbackLocalClock();
  return model.selectedDate || todayDate;
}

export function readDayVitalsContext(model: FondModelType, queries: VitalsQuerySlice) {
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const personalVitals = AsyncResult.isSuccess(queries.personalVitals)
    ? queries.personalVitals.value
    : [];
  const date = readSelectedDate(model, queries);
  const signedInHint = Option.isSome(model.accountUser) ? model.accountUser.value.name : null;
  const profileId = PantryState.resolveActiveProfileId(
    model.activeProfileId,
    profiles,
    signedInHint,
  );
  const userId = readSignedInUserId(model);
  const existingCheckin =
    checkins.find((entry) => entry.profileId === profileId && entry.date === date) ?? null;
  const existingPersonal = userId
    ? (personalVitals.find((entry) => entry.userId === userId && entry.date === date) ?? null)
    : null;
  const resolved = TodayState.resolveDayVitals({
    userId,
    date,
    personalVitals,
    checkin: existingCheckin,
  });
  return { date, profileId, userId, existingCheckin, existingPersonal, resolved };
}

function parseDraftDecimal(
  draft: string | null,
  fallback: number | null,
  options: {
    readonly allowZero: boolean;
    readonly error: string;
    readonly transform?: (val: number) => number;
  },
) {
  if (draft === null) {
    return { ok: true as const, value: fallback };
  }
  const trimmed = draft.trim();
  if (!trimmed) {
    return { ok: true as const, value: null };
  }
  const parsed = Number(trimmed);
  const valid = Number.isFinite(parsed) && (options.allowZero ? parsed >= 0 : parsed > 0);
  if (!valid) {
    return { ok: false as const, error: options.error };
  }
  return {
    ok: true as const,
    value: options.transform ? options.transform(parsed) : parsed,
  };
}

function orNull<T>(value: T | null | undefined): T | null {
  return value ?? null;
}

function readExistingOptionalNumbers(prev: PersonalDailyVitals | null) {
  if (prev === null) {
    return {
      weightLb: null,
      bodyFatPct: null,
      steps: null,
      activeKcal: null,
      restingKcal: null,
      sleepHours: null,
      waterOz: null,
      restingHrBpm: null,
      hrvMs: null,
      creatineDone: false,
      workoutDone: false,
      zone2Done: false,
      healthSyncedAt: null,
    };
  }
  return {
    weightLb: orNull(prev.weightLb),
    bodyFatPct: orNull(prev.bodyFatPct),
    steps: orNull(prev.steps),
    activeKcal: orNull(prev.activeKcal),
    restingKcal: orNull(prev.restingKcal),
    sleepHours: orNull(prev.sleepHours),
    waterOz: orNull(prev.waterOz),
    restingHrBpm: orNull(prev.restingHrBpm),
    hrvMs: orNull(prev.hrvMs),
    creatineDone: prev.creatineDone,
    workoutDone: prev.workoutDone,
    zone2Done: prev.zone2Done,
    healthSyncedAt: orNull(prev.healthSyncedAt),
  };
}

export function buildPersonalVitalsPayload(
  ctx: ReturnType<typeof readDayVitalsContext>,
  overrides: {
    readonly weightLb?: number | null;
    readonly steps?: number | null;
    readonly sleepHours?: number | null;
    readonly waterOz?: number | null;
    readonly creatineDone?: boolean;
    readonly workoutDone?: boolean;
    readonly zone2Done?: boolean;
    readonly source?: 'healthkit' | 'manual' | 'agent';
  },
) {
  const userId = ctx.userId ?? '';
  const prev = ctx.existingPersonal;
  const base = readExistingOptionalNumbers(prev);
  return {
    kind: 'save-personal-vitals' as const,
    id: prev?.id ?? `vitals:${userId}:${ctx.date}`,
    userId,
    date: ctx.date,
    weightLb: pickOverride(overrides.weightLb, base.weightLb),
    bodyFatPct: base.bodyFatPct,
    steps: pickOverride(overrides.steps, base.steps),
    activeKcal: base.activeKcal,
    restingKcal: base.restingKcal,
    sleepHours: pickOverride(overrides.sleepHours, base.sleepHours),
    waterOz: pickOverride(overrides.waterOz, base.waterOz),
    restingHrBpm: base.restingHrBpm,
    hrvMs: base.hrvMs,
    creatineDone: overrides.creatineDone ?? base.creatineDone,
    workoutDone: overrides.workoutDone ?? base.workoutDone,
    zone2Done: overrides.zone2Done ?? base.zone2Done,
    source: overrides.source ?? 'manual',
    healthSyncedAt: base.healthSyncedAt,
  };
}

function legacyCheckinDefaults(existing: DailyCheckin | null) {
  return {
    weightLb: existing?.weightLb ?? null,
    steps: existing?.steps ?? null,
    proteinHit: existing?.proteinHit ?? false,
    kcalHit: existing?.kcalHit ?? false,
    creatine: existing?.creatine ?? false,
    sleepHours: existing?.sleepHours ?? null,
    workoutDone: existing?.workoutDone ?? false,
    zone2Done: existing?.zone2Done ?? false,
  };
}

export function buildHabitMutation(
  spaceId: string,
  ctx: ReturnType<typeof readDayVitalsContext>,
  field: HabitField,
  value: boolean,
) {
  if (ctx.userId && (field === 'creatine' || field === 'workoutDone' || field === 'zone2Done')) {
    return buildPersonalVitalsPayload(ctx, personalHabitPatch(field, value));
  }
  return {
    kind: 'save-checkin' as const,
    id: `${spaceId}:${ctx.profileId}:${ctx.date}`,
    spaceId,
    profileId: ctx.profileId,
    date: ctx.date,
    ...legacyCheckinDefaults(ctx.existingCheckin),
    [field]: value,
  };
}

export function validateVitalsModalSubmission(
  spaceId: string,
  model: FondModelType,
  ctx: ReturnType<typeof readDayVitalsContext>,
) {
  const unit = model.weightUnit;
  const weight = parseDraftDecimal(model.weightDraft, ctx.resolved.weightLb, {
    allowZero: false,
    error: `Enter a valid weight in ${unit} greater than 0.`,
    transform: (val) => Bridge.parseWeightInputToLb(String(val), unit) ?? val,
  });
  if (!weight.ok) {
    return weight;
  }
  const steps = parseDraftDecimal(model.stepsDraft, ctx.resolved.steps, {
    allowZero: true,
    error: 'Enter a valid step count (0 or more).',
    transform: (val) => Math.round(val),
  });
  if (!steps.ok) {
    return steps;
  }
  const sleep = parseDraftDecimal(model.vitalsSleepDraft, ctx.resolved.sleepHours, {
    allowZero: true,
    error: 'Enter valid sleep hours (0 to 24).',
    transform: (val) => Math.min(24, Math.round(val * 10) / 10),
  });
  if (!sleep.ok) {
    return sleep;
  }
  const water = parseDraftDecimal(model.vitalsWaterDraft, ctx.resolved.waterOz, {
    allowZero: true,
    error: 'Enter valid water intake in oz (0 or more).',
    transform: (val) => Math.round(val * 10) / 10,
  });
  if (!water.ok) {
    return water;
  }
  if (ctx.userId) {
    return {
      ok: true as const,
      savedMessage: 'Personal vitals saved.',
      weightChangedLb: model.weightDraft === null ? null : weight.value,
      action: buildPersonalVitalsPayload(ctx, {
        weightLb: weight.value,
        steps: steps.value,
        sleepHours: sleep.value,
        waterOz: water.value,
        source: 'manual',
      }),
    };
  }
  return {
    ok: true as const,
    savedMessage: 'Check-in saved.',
    weightChangedLb: null,
    action: {
      kind: 'save-checkin' as const,
      id: `${spaceId}:${ctx.profileId}:${ctx.date}`,
      spaceId,
      profileId: ctx.profileId,
      date: ctx.date,
      ...legacyCheckinDefaults(ctx.existingCheckin),
      weightLb: weight.value,
      steps: steps.value,
      sleepHours: sleep.value,
    },
  };
}

export function openedEditMealDraft(queries: VitalsQuerySlice, id: string): MealEditorDraft | null {
  const meals = AsyncResult.isSuccess(queries.mealLogs) ? queries.mealLogs.value : [];
  const target = meals.find((meal) => meal.id === id);
  if (!target) {
    return null;
  }
  return {
    id: target.id,
    title: target.title,
    slot: target.mealSlot,
    kcal: String(target.kcal),
    protein: String(target.proteinG),
    carbs: String(target.carbsG),
    fat: String(target.fatG),
    notes: target.notes,
    error: null,
  };
}

function parseMacroInt(raw: string, label: string) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true as const, value: 0 };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false as const, error: `Enter a valid ${label} value (0 or more).` };
  }
  return { ok: true as const, value: Math.round(num) };
}

export function validateEditMealSubmission(editor: MealEditorDraft | null) {
  if (!editor) {
    return null;
  }
  const title = editor.title.trim();
  if (!title) {
    return { ok: false as const, error: 'Enter a meal title.' };
  }
  const kcal = parseMacroInt(editor.kcal, 'calories');
  if (!kcal.ok) {
    return kcal;
  }
  const proteinG = parseMacroInt(editor.protein, 'protein');
  if (!proteinG.ok) {
    return proteinG;
  }
  const carbsG = parseMacroInt(editor.carbs, 'carbs');
  if (!carbsG.ok) {
    return carbsG;
  }
  const fatG = parseMacroInt(editor.fat, 'fat');
  if (!fatG.ok) {
    return fatG;
  }
  return {
    ok: true as const,
    action: {
      kind: 'update-meal-log' as const,
      id: editor.id,
      mealSlot: editor.slot,
      title,
      notes: editor.notes.trim(),
      kcal: kcal.value,
      proteinG: proteinG.value,
      carbsG: carbsG.value,
      fatG: fatG.value,
    },
  };
}
