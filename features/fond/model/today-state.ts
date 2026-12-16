import type { FondProgram, RecipeMatch } from '@features/fond/model/catalog-types';
import type { SparklinePoint } from '@repo/design-system/ui/sparkline-chart-options';
import type { DailyCheckin, HouseholdProfile, MealLog } from '@repo/fond/contract/fond';
import type {
  MealPlanSlot,
  PersonalDailyVitals,
  PersonalWorkoutSession,
} from '@repo/fond/contract/personal';
import * as Bridge from '@repo/fond/ui/health-bridge';
import type { WeightUnit } from '@repo/fond/ui/health-bridge';

const WEEKDAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export type DateStripDay = {
  readonly date: string;
  readonly shortLabel: string;
  readonly dayNum: string;
  readonly isToday: boolean;
  readonly isSelected: boolean;
};

export type TodayTargets = {
  readonly kcalTarget: number;
  readonly trainingKcal: number;
  readonly restKcal: number;
  readonly isTrainingDay: boolean;
  readonly isZone2Day: boolean;
  readonly trainingDayName: string | null;
  readonly proteinTarget: number;
  readonly carbsTarget: number;
  readonly fatTarget: number;
  readonly stepsTarget: number;
  readonly phaseLabel: string;
  readonly avoidSummary: string;
};

export type UpNextCardData = {
  readonly kind: 'workout' | 'dinner' | 'protein' | 'complete';
  readonly badge: string;
  readonly title: string;
  readonly detail: string;
  readonly targetSection: 'train' | 'meals' | 'today';
  readonly ctaLabel: string;
};

export type ResolvedDayVitals = {
  readonly weightLb: number | null;
  readonly bodyFatPct: number | null;
  readonly steps: number | null;
  readonly activeKcal: number | null;
  readonly restingKcal: number | null;
  readonly sleepHours: number | null;
  readonly waterOz: number | null;
  readonly restingHrBpm: number | null;
  readonly hrvMs: number | null;
  readonly creatineDone: boolean;
  readonly workoutDone: boolean;
  readonly zone2Done: boolean;
  readonly source: 'healthkit' | 'manual' | 'agent';
  readonly healthSyncedAt: string | null;
  readonly isPrivateRecord: boolean;
};

function parseUtcDate(dateIso: string): Date {
  const [yStr, mStr, dStr] = dateIso.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const d = Number(dStr) || 1;
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcIso(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateIso: string, offsetDays: number): string {
  const base = parseUtcDate(dateIso);
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return formatUtcIso(base);
}

export function weekdayNameOfDate(dateIso: string): string {
  return WEEKDAY_NAMES[parseUtcDate(dateIso).getUTCDay()] ?? 'monday';
}

export function shortDayKeyOfDate(dateIso: string): string {
  return (SHORT_WEEKDAYS[parseUtcDate(dateIso).getUTCDay()] ?? 'Mon').toLowerCase();
}

export function buildDateStrip(
  todayDate: string,
  selectedDate: string,
): ReadonlyArray<DateStripDay> {
  return [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
    const date = addDaysIso(todayDate, offset);
    const utc = parseUtcDate(date);
    return {
      date,
      shortLabel: SHORT_WEEKDAYS[utc.getUTCDay()] ?? '',
      dayNum: String(utc.getUTCDate()),
      isToday: date === todayDate,
      isSelected: date === selectedDate,
    };
  });
}

export function resolveTrainingDay(program: FondProgram | null, dateIso: string) {
  const weekday = weekdayNameOfDate(dateIso);
  const scheduledDayId = program?.schedule[weekday] ?? null;
  const dayInfo = scheduledDayId ? (program?.days[scheduledDayId] ?? null) : null;
  const isTraining =
    Boolean(program?.training_days.includes(weekday)) ||
    dayInfo?.kind === 'lifting' ||
    dayInfo?.kind === 'strength' ||
    dayInfo?.kind === 'training';
  const isZone2 = Boolean(program?.zone2_days.includes(weekday)) || dayInfo?.kind === 'zone2';
  return {
    isTraining,
    isZone2,
    dayId: scheduledDayId,
    dayName: dayInfo?.name ?? null,
  };
}

export function resolveDailyTargets(
  profile: HouseholdProfile | null,
  program: FondProgram | null,
  dateIso: string,
): TodayTargets {
  const baseKcal = profile?.kcalTarget ?? 2250;
  const trainingKcal = profile?.trainingKcalTarget ?? baseKcal;
  const restKcal = profile?.restKcalTarget ?? baseKcal;
  const schedule = resolveTrainingDay(program, dateIso);
  const kcalTarget = schedule.isTraining ? trainingKcal : restKcal;
  return {
    kcalTarget,
    trainingKcal,
    restKcal,
    isTrainingDay: schedule.isTraining,
    isZone2Day: schedule.isZone2,
    trainingDayName: schedule.dayName,
    proteinTarget: profile?.proteinTarget ?? 175,
    carbsTarget: profile?.carbsTarget ?? 215,
    fatTarget: profile?.fatTarget ?? 70,
    stepsTarget: profile?.stepsDaily ?? 8000,
    phaseLabel: profile ? profile.phase.toUpperCase() : 'CUT',
    avoidSummary: profile?.avoidList.join(', ') || 'No avoids',
  };
}

function fromPersonalVitals(mine: PersonalDailyVitals): ResolvedDayVitals {
  return {
    weightLb: mine.weightLb ?? null,
    bodyFatPct: mine.bodyFatPct ?? null,
    steps: mine.steps ?? null,
    activeKcal: mine.activeKcal ?? null,
    restingKcal: mine.restingKcal ?? null,
    sleepHours: mine.sleepHours ?? null,
    waterOz: mine.waterOz ?? null,
    restingHrBpm: mine.restingHrBpm ?? null,
    hrvMs: mine.hrvMs ?? null,
    creatineDone: mine.creatineDone,
    workoutDone: mine.workoutDone,
    zone2Done: mine.zone2Done,
    source: mine.source,
    healthSyncedAt: mine.healthSyncedAt ?? null,
    isPrivateRecord: true,
  };
}

function fromLegacyCheckin(
  checkin: DailyCheckin | null,
  isPrivateRecord: boolean,
): ResolvedDayVitals {
  return {
    weightLb: checkin?.weightLb ?? null,
    bodyFatPct: null,
    steps: checkin?.steps ?? null,
    activeKcal: null,
    restingKcal: null,
    sleepHours: checkin?.sleepHours ?? null,
    waterOz: null,
    restingHrBpm: null,
    hrvMs: null,
    creatineDone: checkin?.creatine ?? false,
    workoutDone: checkin?.workoutDone ?? false,
    zone2Done: checkin?.zone2Done ?? false,
    source: 'manual',
    healthSyncedAt: null,
    isPrivateRecord,
  };
}

export function resolveDayVitals(input: {
  readonly userId: string | null;
  readonly date: string;
  readonly personalVitals: ReadonlyArray<PersonalDailyVitals>;
  readonly checkin: DailyCheckin | null;
}): ResolvedDayVitals {
  const mine = input.userId
    ? input.personalVitals.find(
        (entry) => entry.userId === input.userId && entry.date === input.date,
      )
    : undefined;
  return mine === undefined
    ? fromLegacyCheckin(input.checkin, Boolean(input.userId))
    : fromPersonalVitals(mine);
}

export function buildWeightSparkline(input: {
  readonly userId: string | null;
  readonly selectedDate: string;
  readonly personalVitals: ReadonlyArray<PersonalDailyVitals>;
  readonly checkins: ReadonlyArray<DailyCheckin>;
  readonly activeProfileId: string;
  readonly weightUnit: WeightUnit;
}): ReadonlyArray<SparklinePoint> {
  const days = buildDateStrip(input.selectedDate, input.selectedDate);
  const points: SparklinePoint[] = [];
  for (const day of days) {
    const personal = input.userId
      ? input.personalVitals.find((v) => v.userId === input.userId && v.date === day.date)
      : undefined;
    const legacy = input.checkins.find(
      (c) => c.profileId === input.activeProfileId && c.date === day.date,
    );
    const weightLb = personal?.weightLb ?? legacy?.weightLb ?? null;
    if (weightLb !== null) {
      points.push({
        label: `${day.shortLabel} ${day.dayNum}`,
        value: Bridge.convertWeightFromLb(weightLb, input.weightUnit),
      });
    }
  }
  return points;
}

export function sumMacrosForMeals(meals: ReadonlyArray<MealLog>) {
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  for (const meal of meals) {
    kcal += meal.kcal;
    proteinG += meal.proteinG;
    carbsG += meal.carbsG;
    fatG += meal.fatG;
  }
  return { kcal, proteinG, carbsG, fatG };
}

export function resolveUpNextCard(input: {
  readonly targets: TodayTargets;
  readonly vitals: ResolvedDayVitals;
  readonly dayMeals: ReadonlyArray<MealLog>;
  readonly macros: { readonly kcal: number; readonly proteinG: number };
  readonly mealPlanSlots: ReadonlyArray<MealPlanSlot>;
  readonly weekOf: string;
  readonly selectedDate: string;
  readonly recipeMatches: ReadonlyArray<RecipeMatch>;
  readonly workouts: ReadonlyArray<PersonalWorkoutSession>;
}): UpNextCardData {
  const loggedWorkout = input.workouts.some((w) => w.date === input.selectedDate);
  if (input.targets.isTrainingDay && !input.vitals.workoutDone && !loggedWorkout) {
    return {
      kind: 'workout',
      badge: 'Training day',
      title: input.targets.trainingDayName ?? 'Strength session scheduled',
      detail: `Training calorie budget (${input.targets.trainingKcal} kcal) is active for today.`,
      targetSection: 'train',
      ctaLabel: 'Open Train',
    };
  }
  const hasDinner = input.dayMeals.some((m) => m.mealSlot === 'dinner');
  if (!hasDinner) {
    const dayKey = shortDayKeyOfDate(input.selectedDate);
    const slot = input.mealPlanSlots.find(
      (s) => s.weekOf === input.weekOf && s.dayKey === dayKey && s.mealSlot === 'dinner',
    );
    const matchedSlot = slot
      ? input.recipeMatches.find((m) => m.recipe.id === slot.recipeId)
      : undefined;
    const candidate =
      matchedSlot ?? input.recipeMatches.find((m) => m.readyNow) ?? input.recipeMatches[0];
    if (candidate) {
      const pantryCopy = candidate.readyNow
        ? 'All ingredients in your pantry'
        : `${candidate.missingCount} missing from pantry`;
      return {
        kind: 'dinner',
        badge: matchedSlot ? 'Planned dinner' : 'Dinner idea',
        title: candidate.recipe.name,
        detail: `${candidate.recipe.minutes.total} min · ${candidate.recipe.cuisine} · ${pantryCopy}`,
        targetSection: 'meals',
        ctaLabel: 'View in Meals',
      };
    }
  }
  const proteinGap = input.targets.proteinTarget - input.macros.proteinG;
  if (proteinGap > 25) {
    return {
      kind: 'protein',
      badge: 'Protein check',
      title: `${proteinGap}g protein remaining`,
      detail: 'Pick a high-protein snack or ready recipe to close your target smoothly.',
      targetSection: 'meals',
      ctaLabel: 'Browse recipes',
    };
  }
  return {
    kind: 'complete',
    badge: 'On track',
    title: 'Daily essentials looking solid',
    detail: `${input.macros.kcal} / ${input.targets.kcalTarget} kcal logged so far.`,
    targetSection: 'today',
    ctaLabel: 'Review',
  };
}

export function formatWeightForUnit(weightLb: number | null, unit: WeightUnit): string {
  if (weightLb === null) {
    return 'Not logged';
  }
  return Bridge.formatWeight(weightLb, unit);
}

export function autoHabitStatus(
  targets: TodayTargets,
  macros: { readonly kcal: number; readonly proteinG: number },
) {
  const proteinHit = macros.proteinG >= Math.round(targets.proteinTarget * 0.95);
  const lowWindow = Math.round(targets.kcalTarget * 0.9);
  const highWindow = Math.round(targets.kcalTarget * 1.1);
  const kcalHit = macros.kcal > 0 && macros.kcal >= lowWindow && macros.kcal <= highWindow;
  return { proteinHit, kcalHit };
}

export function humanMealSource(source: MealLog['source']): string {
  if (source === 'photo') {
    return 'Photo';
  }
  if (source === 'agent') {
    return 'Fond';
  }
  if (source === 'recipe') {
    return 'Recipe';
  }
  return 'Manual';
}

export function humanMealSlot(slot: MealLog['mealSlot']): string {
  return `${slot.slice(0, 1).toUpperCase()}${slot.slice(1)}`;
}
