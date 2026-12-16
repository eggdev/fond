import type { FondMessage, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as PantryState from '@features/fond/model/pantry-state';
import * as TodayClock from '@features/fond/model/today-clock-query';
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
    : TodayClock.fallbackLocalClock();
}

export function readSignedInHint(model: FondModelType): string | null {
  return Option.isSome(model.accountUser) ? model.accountUser.value.name : null;
}

export function readCheckinSnapshot(
  queries: FondQuerySnapshot,
  selectedProfileId: string,
  signedInHint?: string | null,
): CheckinSnapshot {
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const { todayDate, weekOf } = readClock(queries);
  const profileId = PantryState.resolveActiveProfileId(selectedProfileId, profiles, signedInHint);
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
      signedInHint: readSignedInHint(model),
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

export function formatBiometricsDraft(
  draft: string | null,
  saved: number | null | undefined,
): string {
  if (draft !== null) {
    return draft;
  }
  return saved === null || saved === undefined ? '' : String(saved);
}

export function parseOptionalNumber(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && value > 0 ? value : null;
}

type ParsedDraftNumber =
  | { readonly ok: true; readonly value: number | null }
  | { readonly ok: false; readonly error: string };

function resolveDraftNumericField(
  draft: string | null,
  existing: number | null | undefined,
  options: { readonly allowZero: boolean; readonly error: string; readonly round?: boolean },
): ParsedDraftNumber {
  if (draft === null) {
    return { ok: true, value: existing ?? null };
  }
  const trimmed = draft.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  const value = Number(trimmed);
  const valid = Number.isFinite(value) && (options.allowZero ? value >= 0 : value > 0);
  if (!valid) {
    return { ok: false, error: options.error };
  }
  return { ok: true, value: options.round ? Math.round(value) : value };
}

function checkinBase(spaceId: string, snapshot: CheckinSnapshot) {
  const { existing } = snapshot;
  return {
    kind: 'save-checkin' as const,
    id: `${snapshot.profileId}:${snapshot.todayDate}`,
    spaceId,
    profileId: snapshot.profileId,
    date: snapshot.todayDate,
    proteinHit: existing?.proteinHit ?? false,
    kcalHit: existing?.kcalHit ?? false,
    creatine: existing?.creatine ?? false,
    sleepHours: existing?.sleepHours ?? null,
    workoutDone: existing?.workoutDone ?? false,
    zone2Done: existing?.zone2Done ?? false,
  };
}

export function buildHabitCheckinAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
  field: (typeof FondMessage.cases.ToggledCheckinHabit.Type)['field'],
  value: boolean,
) {
  return {
    ...checkinBase(spaceId, snapshot),
    weightLb: snapshot.existing?.weightLb ?? parseOptionalNumber(model.weightDraft),
    steps: snapshot.existing?.steps ?? parseOptionalNumber(model.stepsDraft),
    [field]: value,
  };
}

export function parseBiometricsSubmission(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
) {
  const weight = resolveDraftNumericField(model.weightDraft, snapshot.existing?.weightLb, {
    allowZero: false,
    error: 'Enter a valid weight in pounds greater than 0.',
  });
  if (!weight.ok) {
    return weight;
  }
  const steps = resolveDraftNumericField(model.stepsDraft, snapshot.existing?.steps, {
    allowZero: true,
    round: true,
    error: 'Enter a valid step count (0 or more).',
  });
  if (!steps.ok) {
    return steps;
  }
  return {
    ok: true as const,
    savedMessage: 'Check-in saved.',
    action: {
      ...checkinBase(spaceId, snapshot),
      weightLb: weight.value,
      steps: steps.value,
    },
  };
}

function resolveSimpleDraftNumber(
  draft: string | null,
  fallback: number | null,
  round: boolean,
): number | null {
  if (draft === '') {
    return null;
  }
  const parsed = parseOptionalNumber(draft);
  if (parsed === null) {
    return fallback;
  }
  return round ? Math.round(parsed) : parsed;
}

export function buildSavedCheckinAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
) {
  return {
    ...checkinBase(spaceId, snapshot),
    weightLb: resolveSimpleDraftNumber(
      model.weightDraft,
      snapshot.existing?.weightLb ?? null,
      false,
    ),
    steps: resolveSimpleDraftNumber(model.stepsDraft, snapshot.existing?.steps ?? null, true),
  };
}

export function validateNewMemberDraft(model: FondModelType): string | null {
  if (!model.newMemberName.trim()) {
    return 'Enter a member name to add a profile.';
  }
  if (model.newMemberKcal.trim() && parseOptionalNumber(model.newMemberKcal) === null) {
    return 'Enter a valid daily calorie target greater than 0.';
  }
  if (model.newMemberProtein.trim() && parseOptionalNumber(model.newMemberProtein) === null) {
    return 'Enter a valid daily protein target greater than 0.';
  }
  return null;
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
