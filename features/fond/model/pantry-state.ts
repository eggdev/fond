import * as CatalogTypes from '@features/fond/model/catalog-types';
import type {
  FondCatalogPayload,
  FondIngredient,
  FondProgram,
  RecipeMatch,
} from '@features/fond/model/catalog-types';
import type { PantryZoneFilter } from '@features/fond/model/fond-messages';
import type {
  DailyCheckin,
  HouseholdProfile,
  MealLog,
  MealVote,
  PantryItem,
  PantryLevel,
  PantryStorage,
  ShoppingAisle,
  ShoppingListItem,
} from '@repo/fond/contract/fond';
import type {
  MealPlanSlot,
  PersonalDailyVitals,
  PersonalWorkoutSession,
} from '@repo/fond/contract/personal';
import type { WeightUnit } from '@repo/fond/ui/health-bridge';
import { Array } from 'effect';

export const ZONE_ORDER: ReadonlyArray<PantryStorage> = ['freezer', 'fridge', 'pantry', 'counter'];

export const ZONE_LABELS: Readonly<globalThis.Record<PantryStorage, string>> = {
  freezer: 'Freezer',
  fridge: 'Fridge',
  pantry: 'Pantry',
  counter: 'Counter',
};

export const AISLE_ORDER: ReadonlyArray<ShoppingAisle> = [
  'produce',
  'meat',
  'dairy',
  'pantry',
  'frozen',
  'bakery',
  'other',
];

export const AISLE_LABELS: Readonly<globalThis.Record<ShoppingAisle, string>> = {
  produce: 'Produce',
  meat: 'Meat & Seafood',
  dairy: 'Dairy',
  pantry: 'Pantry',
  frozen: 'Frozen',
  bakery: 'Bakery',
  other: 'Other',
};

export type ShoppingGroup = {
  readonly aisle: ShoppingAisle;
  readonly label: string;
  readonly items: ReadonlyArray<ShoppingListItem>;
};

export const LEVEL_LABELS: Readonly<globalThis.Record<PantryLevel, string>> = {
  full: 'Full',
  mostly: 'Mostly',
  half: 'Half',
  low: 'Low',
  out: 'Out',
};

export const LEVEL_PILLS: ReadonlyArray<readonly [id: PantryLevel, label: string]> = [
  ['full', 'Full'],
  ['half', 'Half'],
  ['low', 'Low'],
  ['out', 'Out'],
];

export const WEEKDAY_ORDER: ReadonlyArray<string> = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const WEEKDAY_LABELS: Readonly<globalThis.Record<string, string>> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

export type FondViewState = {
  readonly pantryItems: ReadonlyArray<PantryItem>;
  readonly needsReviewItems: ReadonlyArray<PantryItem>;
  readonly confirmedItems: ReadonlyArray<PantryItem>;
  readonly visibleItems: ReadonlyArray<PantryItem>;
  readonly zoneCounts: Readonly<globalThis.Record<PantryStorage, number>>;
  readonly profiles: ReadonlyArray<HouseholdProfile>;
  readonly activeProfile: HouseholdProfile | null;
  readonly activeProfileId: string;
  readonly todayDate: string;
  readonly selectedDate: string;
  readonly weekOf: string;
  readonly todayCheckin: DailyCheckin | null;
  readonly todayMeals: ReadonlyArray<MealLog>;
  readonly allMealLogs: ReadonlyArray<MealLog>;
  readonly checkins: ReadonlyArray<DailyCheckin>;
  readonly personalVitals: ReadonlyArray<PersonalDailyVitals>;
  readonly personalWorkouts: ReadonlyArray<PersonalWorkoutSession>;
  readonly mealPlanSlots: ReadonlyArray<MealPlanSlot>;
  readonly userId: string | null;
  readonly weightUnit: WeightUnit;
  readonly todayMacros: {
    readonly kcal: number;
    readonly proteinG: number;
    readonly carbsG: number;
    readonly fatG: number;
  };
  readonly weekVotes: ReadonlyArray<MealVote>;
  readonly recipeMatches: ReadonlyArray<RecipeMatch>;
  readonly readyRecipesCount: number;
  readonly almostReadyCount: number;
  readonly ingredientMap: ReadonlyMap<string, FondIngredient>;
  readonly activeProgram: FondProgram | null;
  readonly isHouseholdEmpty: boolean;
  readonly shoppingItems: ReadonlyArray<ShoppingListItem>;
  readonly uncheckedShoppingCount: number;
  readonly checkedShoppingCount: number;
  readonly shoppingGroups: ReadonlyArray<ShoppingGroup>;
  readonly openShoppingGroups: ReadonlyArray<ShoppingGroup>;
  readonly checkedShoppingItems: ReadonlyArray<ShoppingListItem>;
};

export function resolveActiveProfileId(
  selectedProfileId: string,
  profiles: ReadonlyArray<HouseholdProfile>,
  signedInHint?: string | null,
): string {
  if (selectedProfileId && profiles.some((profile) => profile.id === selectedProfileId)) {
    return selectedProfileId;
  }
  const normalizedHint = signedInHint?.trim().toLowerCase() ?? '';
  if (normalizedHint) {
    const matched = profiles.find(
      (profile) =>
        profile.id.toLowerCase() === normalizedHint ||
        profile.name.trim().toLowerCase() === normalizedHint,
    );
    if (matched) {
      return matched.id;
    }
  }
  if (profiles[0]) {
    return profiles[0].id;
  }
  return selectedProfileId || 'member';
}

export function formatLotAmount(item: PantryItem): string {
  const formatted = Number.isInteger(item.amount) ? String(item.amount) : item.amount.toFixed(1);
  return `${formatted} ${item.unit}`;
}

export function itemCountLabel(count: number): string {
  return count === 1 ? '1 item' : `${count} items`;
}

export function normalizeLevelPill(level: PantryLevel): PantryLevel {
  return level === 'mostly' ? 'full' : level;
}

export function recipeHasAvoid(
  recipe: RecipeMatch['recipe'],
  avoidList: ReadonlyArray<string>,
): string | null {
  if (Array.isReadonlyArrayEmpty(avoidList)) {
    return null;
  }
  const lowered = avoidList.map((entry) => entry.toLowerCase());
  const protein = recipe.protein.toLowerCase();
  for (const avoid of lowered) {
    if (protein.includes(avoid)) {
      return avoid;
    }
    if (recipe.ingredients.some((ing) => ing.item.toLowerCase().includes(avoid))) {
      return avoid;
    }
  }
  return null;
}

export function computeInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  if (Array.isReadonlyArrayEmpty(words)) {
    return 'M';
  }
  if (words.length === 1) {
    return (words[0] ?? 'M').slice(0, 2).toUpperCase();
  }
  return `${(words[0] ?? '').slice(0, 1)}${(words[1] ?? '').slice(0, 1)}`.toUpperCase();
}

export function deriveFondViewState(input: {
  readonly pantryItems: ReadonlyArray<PantryItem>;
  readonly profiles: ReadonlyArray<HouseholdProfile>;
  readonly checkins: ReadonlyArray<DailyCheckin>;
  readonly mealVotes: ReadonlyArray<MealVote>;
  readonly mealLogs: ReadonlyArray<MealLog>;
  readonly shoppingItems?: ReadonlyArray<ShoppingListItem>;
  readonly catalog: FondCatalogPayload;
  readonly selectedProfileId: string;
  readonly signedInHint?: string | null | undefined;
  readonly zoneFilter: PantryZoneFilter;
  readonly todayDate: string;
  readonly selectedDate?: string | null | undefined;
  readonly weekOf: string;
  readonly userId?: string | null | undefined;
  readonly weightUnit?: WeightUnit | undefined;
  readonly personalVitals?: ReadonlyArray<PersonalDailyVitals> | undefined;
  readonly personalWorkouts?: ReadonlyArray<PersonalWorkoutSession> | undefined;
  readonly mealPlanSlots?: ReadonlyArray<MealPlanSlot> | undefined;
}): FondViewState {
  const needsReviewItems = input.pantryItems.filter((item) => item.matchStatus === 'needs-review');
  const confirmedItems = input.pantryItems.filter((item) => item.matchStatus !== 'needs-review');

  const zoneCounts: globalThis.Record<PantryStorage, number> = {
    freezer: 0,
    fridge: 0,
    pantry: 0,
    counter: 0,
  };
  for (const item of confirmedItems) {
    zoneCounts[item.storage] += 1;
  }

  const visibleItems = (() => {
    if (input.zoneFilter === 'all') {
      return confirmedItems;
    }
    if (input.zoneFilter === 'review') {
      return needsReviewItems;
    }
    return confirmedItems.filter((item) => item.storage === input.zoneFilter);
  })();

  const activeProfileId = resolveActiveProfileId(
    input.selectedProfileId,
    input.profiles,
    input.signedInHint,
  );
  const selectedDate = input.selectedDate || input.todayDate;
  const activeProfile =
    input.profiles.find((profile) => profile.id === activeProfileId) ?? input.profiles[0] ?? null;

  const todayCheckin =
    input.checkins.find(
      (entry) => entry.profileId === activeProfileId && entry.date === selectedDate,
    ) ?? null;

  const todayMeals = input.mealLogs.filter(
    (meal) => meal.profileId === activeProfileId && meal.date === selectedDate,
  );
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  for (const meal of todayMeals) {
    kcal += meal.kcal;
    proteinG += meal.proteinG;
    carbsG += meal.carbsG;
    fatG += meal.fatG;
  }
  const todayMacros = { kcal, proteinG, carbsG, fatG };

  const weekVotes = input.mealVotes.filter((vote) => vote.weekOf === input.weekOf);
  const recipeMatches = CatalogTypes.scoreRecipesAgainstPantry(
    input.catalog.recipes,
    input.pantryItems,
  );
  const readyRecipesCount = recipeMatches.filter((match) => match.readyNow).length;
  const almostReadyCount = recipeMatches.filter((match) => match.almostReady).length;
  const ingredientMap = new Map(input.catalog.ingredients.map((ing) => [ing.id, ing]));

  const desiredProgramId = activeProfile?.programId ?? 'shred-upper-lower-4day';
  const activeProgram =
    input.catalog.programs.find((program) => program.id === desiredProgramId) ??
    input.catalog.programs[0] ??
    null;

  const shoppingItems = input.shoppingItems ?? [];
  const openShoppingItems = shoppingItems.filter((item) => !item.checked);
  const checkedShoppingItems = shoppingItems.filter((item) => item.checked);
  const openShoppingGroups: ReadonlyArray<ShoppingGroup> = AISLE_ORDER.map((aisle) => ({
    aisle,
    label: AISLE_LABELS[aisle],
    items: openShoppingItems.filter((item) => item.aisle === aisle),
  })).filter((group) => Array.isReadonlyArrayNonEmpty(group.items));

  return {
    pantryItems: input.pantryItems,
    needsReviewItems,
    confirmedItems,
    visibleItems,
    zoneCounts,
    profiles: input.profiles,
    activeProfile,
    activeProfileId,
    todayDate: input.todayDate,
    selectedDate,
    weekOf: input.weekOf,
    todayCheckin,
    todayMeals,
    allMealLogs: input.mealLogs,
    checkins: input.checkins,
    personalVitals: input.personalVitals ?? [],
    personalWorkouts: input.personalWorkouts ?? [],
    mealPlanSlots: input.mealPlanSlots ?? [],
    userId: input.userId ?? null,
    weightUnit: input.weightUnit ?? 'lb',
    todayMacros,
    weekVotes,
    recipeMatches,
    readyRecipesCount,
    almostReadyCount,
    ingredientMap,
    activeProgram,
    isHouseholdEmpty:
      Array.isReadonlyArrayEmpty(input.pantryItems) && Array.isReadonlyArrayEmpty(input.profiles),
    shoppingItems,
    uncheckedShoppingCount: openShoppingItems.length,
    checkedShoppingCount: checkedShoppingItems.length,
    shoppingGroups: openShoppingGroups,
    openShoppingGroups,
    checkedShoppingItems,
  };
}
