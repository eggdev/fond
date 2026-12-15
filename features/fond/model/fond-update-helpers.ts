import type { FondMessage, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as PantryState from '@features/fond/model/pantry-state';
import type {
  DailyCheckin,
  HouseholdProfile,
  MealLog,
  MealVote,
  PantryItem,
} from '@repo/fond/contract/fond';
import { Option } from 'effect';
import { AsyncResult } from 'effect/reactivity';

const FALLBACK_TODAY = '2026-12-15';
const FALLBACK_WEEK_OF = '2026-12-14';

export type FondQuerySnapshot = {
  readonly pantry: AsyncResult.AsyncResult<ReadonlyArray<PantryItem>, unknown>;
  readonly profiles: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>;
  readonly checkins: AsyncResult.AsyncResult<ReadonlyArray<DailyCheckin>, unknown>;
  readonly mealVotes: AsyncResult.AsyncResult<ReadonlyArray<MealVote>, unknown>;
  readonly mealLogs: AsyncResult.AsyncResult<ReadonlyArray<MealLog>, unknown>;
  readonly clock: AsyncResult.AsyncResult<
    { readonly todayDate: string; readonly weekOf: string },
    unknown
  >;
  readonly rejection: AsyncResult.AsyncResult<
    { readonly reason: string } | null | undefined,
    unknown
  >;
};

export function readClock(queries: FondQuerySnapshot) {
  return AsyncResult.isSuccess(queries.clock)
    ? queries.clock.value
    : { todayDate: FALLBACK_TODAY, weekOf: FALLBACK_WEEK_OF };
}

export function readCheckinSnapshot(
  queries: FondQuerySnapshot,
  selectedProfileId: string,
): CheckinSnapshot {
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const { todayDate, weekOf } = readClock(queries);
  const profileId = PantryState.resolveActiveProfileId(selectedProfileId, profiles);
  const existing =
    checkins.find((entry) => entry.profileId === profileId && entry.date === todayDate) ?? null;
  return { profileId, todayDate, weekOf, existing, profiles };
}

export function deriveFondContent(model: FondModelType, queries: FondQuerySnapshot) {
  const pantryItems = AsyncResult.isSuccess(queries.pantry) ? queries.pantry.value : [];
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const mealVotes = AsyncResult.isSuccess(queries.mealVotes) ? queries.mealVotes.value : [];
  const mealLogs = AsyncResult.isSuccess(queries.mealLogs) ? queries.mealLogs.value : [];
  const { todayDate, weekOf } = readClock(queries);
  const maybeRejection = AsyncResult.isSuccess(queries.rejection)
    ? Option.fromNullishOr(queries.rejection.value)
    : Option.none();
  const loadingSync =
    AsyncResult.isInitial(queries.pantry) || AsyncResult.isInitial(queries.profiles);

  return {
    loadingSync,
    maybeRejection,
    state: PantryState.deriveFondViewState({
      pantryItems,
      profiles,
      checkins,
      mealVotes,
      mealLogs,
      catalog: model.catalog,
      selectedProfileId: model.activeProfileId,
      zoneFilter: model.zoneFilter,
      todayDate,
      weekOf,
    }),
  };
}

export type CheckinSnapshot = {
  readonly profileId: string;
  readonly todayDate: string;
  readonly weekOf: string;
  readonly existing: DailyCheckin | null;
  readonly profiles: ReadonlyArray<HouseholdProfile>;
};

export function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function buildHabitCheckinAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
  field: (typeof FondMessage.cases.ToggledCheckinHabit.Type)['field'],
  value: boolean,
) {
  return {
    kind: 'save-checkin' as const,
    id: `${snapshot.profileId}:${snapshot.todayDate}`,
    spaceId,
    profileId: snapshot.profileId,
    date: snapshot.todayDate,
    weightLb: snapshot.existing?.weightLb ?? parseOptionalNumber(model.weightDraft),
    steps: snapshot.existing?.steps ?? parseOptionalNumber(model.stepsDraft),
    sleepHours: snapshot.existing?.sleepHours ?? null,
    proteinHit: snapshot.existing?.proteinHit ?? false,
    kcalHit: snapshot.existing?.kcalHit ?? false,
    creatine: snapshot.existing?.creatine ?? false,
    workoutDone: snapshot.existing?.workoutDone ?? false,
    zone2Done: snapshot.existing?.zone2Done ?? false,
    [field]: value,
  };
}

export function buildSavedCheckinAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
) {
  const parsedWeight = parseOptionalNumber(model.weightDraft);
  const parsedSteps = parseOptionalNumber(model.stepsDraft);
  return {
    kind: 'save-checkin' as const,
    id: `${snapshot.profileId}:${snapshot.todayDate}`,
    spaceId,
    profileId: snapshot.profileId,
    date: snapshot.todayDate,
    weightLb: parsedWeight ?? snapshot.existing?.weightLb ?? null,
    steps: parsedSteps === null ? (snapshot.existing?.steps ?? null) : Math.round(parsedSteps),
    proteinHit: snapshot.existing?.proteinHit ?? false,
    kcalHit: snapshot.existing?.kcalHit ?? false,
    creatine: snapshot.existing?.creatine ?? false,
    sleepHours: snapshot.existing?.sleepHours ?? null,
    workoutDone: snapshot.existing?.workoutDone ?? false,
    zone2Done: snapshot.existing?.zone2Done ?? false,
  };
}

export function buildNewMemberAction(
  spaceId: string,
  name: string,
  model: FondModelType,
  profileCount: number,
) {
  const id = PantryParser.slugify(name);
  const kcalTarget = Math.round(parseOptionalNumber(model.newMemberKcal) ?? 2000);
  const proteinTarget = Math.round(parseOptionalNumber(model.newMemberProtein) ?? 150);
  const fatTarget = Math.round((kcalTarget * 0.28) / 9);
  const carbsTarget = Math.max(
    80,
    Math.round((kcalTarget - proteinTarget * 4 - fatTarget * 9) / 4),
  );
  return {
    id,
    action: {
      kind: 'upsert-profile' as const,
      id,
      spaceId,
      name,
      initials: PantryState.computeInitials(name),
      colorSlot: profileCount,
      kcalTarget,
      proteinTarget,
      carbsTarget,
      fatTarget,
      programId: model.newMemberProgramId || 'shred-upper-lower-4day',
    },
  };
}
