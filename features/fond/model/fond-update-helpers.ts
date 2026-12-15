import type { FondMessage, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as PantryState from '@features/fond/model/pantry-state';
import type {
  DailyCheckin,
  HouseholdProfile,
  MealLog,
  MealVote,
  PantryItem,
  ShoppingListItem,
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
  readonly shoppingList: AsyncResult.AsyncResult<ReadonlyArray<ShoppingListItem>, unknown>;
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

export function readShoppingItems(queries: FondQuerySnapshot): ReadonlyArray<ShoppingListItem> {
  return AsyncResult.isSuccess(queries.shoppingList) ? queries.shoppingList.value : [];
}

export function readOpenShoppingNames(queries: FondQuerySnapshot): ReadonlyArray<string> {
  return readShoppingItems(queries)
    .filter((item) => !item.checked)
    .map((item) => item.name);
}

export function readCheckedShoppingItems(
  queries: FondQuerySnapshot,
): ReadonlyArray<ShoppingListItem> {
  return readShoppingItems(queries).filter((item) => item.checked);
}

export function pantryAddFinishedPatch(
  model: FondModelType,
  addedCount: number,
  error: string | null,
) {
  return {
    addingPantry: false,
    captureText: addedCount > 0 && error === null ? '' : model.captureText,
    pantryAddError: error,
  };
}

export function buildCastVoteAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  recipeId: string,
  vote: (typeof FondMessage.cases.CastMealVote.Type)['vote'],
) {
  return {
    kind: 'cast-vote' as const,
    id: `${snapshot.weekOf}:${snapshot.profileId}:${recipeId}`,
    spaceId,
    weekOf: snapshot.weekOf,
    profileId: snapshot.profileId,
    recipeId,
    vote,
  };
}

export function formatShoppingAddBanner(addedCount: number): string {
  if (addedCount === 0) {
    return 'Those items are already on your shopping list.';
  }
  return addedCount === 1
    ? 'Added 1 item to your shopping list.'
    : `Added ${addedCount} items to your shopping list.`;
}

export function formatShoppingMoveBanner(movedCount: number): string {
  return movedCount === 1
    ? 'Moved 1 item to your pantry.'
    : `Moved ${movedCount} items to your pantry.`;
}

export function formatShoppingClearBanner(clearedCount: number): string {
  return clearedCount === 1 ? 'Cleared 1 checked item.' : `Cleared ${clearedCount} checked items.`;
}

export function shoppingAddFinishedPatch(addedCount: number, error: string | null) {
  if (error !== null) {
    return { addingShopping: false, shoppingError: error, shoppingBanner: null };
  }
  return {
    addingShopping: false,
    shoppingDraft: '',
    shoppingError: null,
    shoppingBanner: formatShoppingAddBanner(addedCount),
  };
}

export function shoppingMoveFinishedPatch(movedCount: number, error: string | null) {
  if (error !== null) {
    return { movingShopping: false, shoppingError: error, shoppingBanner: null };
  }
  return {
    movingShopping: false,
    shoppingError: null,
    shoppingBanner: formatShoppingMoveBanner(movedCount),
  };
}

export const ACCOUNT_SIGNED_OUT_PATCH = {
  signingOut: false,
  accountLoading: false,
  accountUser: Option.none(),
  householdInfo: Option.none(),
  inviteCodeDraft: '',
  joinHouseholdError: null,
  joinHouseholdSuccess: null,
} as const;

export const ACCOUNT_JOIN_SUCCEEDED_PATCH = {
  joiningHousehold: false,
  inviteCodeDraft: '',
  joinHouseholdError: null,
  joinHouseholdSuccess: 'Joined household. Shared pantry and Blueprint data synced.',
} as const;

export function deriveFondContent(model: FondModelType, queries: FondQuerySnapshot) {
  const pantryItems = AsyncResult.isSuccess(queries.pantry) ? queries.pantry.value : [];
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const mealVotes = AsyncResult.isSuccess(queries.mealVotes) ? queries.mealVotes.value : [];
  const mealLogs = AsyncResult.isSuccess(queries.mealLogs) ? queries.mealLogs.value : [];
  const shoppingItems = readShoppingItems(queries);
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
      shoppingItems,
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
