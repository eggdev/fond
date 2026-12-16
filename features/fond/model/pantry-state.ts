import * as CatalogTypes from '@features/fond/model/catalog-types';
import type {
  FondCatalogPayload,
  FondIngredient,
  FondProgram,
  RecipeMatch,
} from '@features/fond/model/catalog-types';
import type { PantryStockFilterType, PantryZoneFilter } from '@features/fond/model/fond-messages';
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
  readonly inStockItems: ReadonlyArray<PantryItem>;
  readonly lowOrOutItems: ReadonlyArray<PantryItem>;
  readonly expiringSoonItems: ReadonlyArray<PantryItem>;
  readonly visibleItems: ReadonlyArray<PantryItem>;
  readonly weekMealPlan: ReadonlyArray<MealPlanSlot>;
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

function ymdToEpochDay(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(ymd.trim());
  if (!match?.[1] || !match[2] || !match[3]) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const y = month <= 2 ? year - 1 : year;
  const m = month <= 2 ? month + 12 : month;
  return Math.floor((146_097 * (y + 4800)) / 400) + Math.floor((153 * (m - 3) + 2) / 5) + day;
}

export function daysUntilUseBy(useBy: string | null | undefined, todayDate: string): number | null {
  if (!useBy) {
    return null;
  }
  const target = ymdToEpochDay(useBy);
  const today = ymdToEpochDay(todayDate);
  if (target === null || today === null) {
    return null;
  }
  return target - today;
}

export function isUseBySoon(useBy: string | null | undefined, todayDate: string): boolean {
  const diff = daysUntilUseBy(useBy, todayDate);
  return diff !== null && diff <= 3;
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

function resolveStockPool(
  stockFilter: PantryStockFilterType,
  confirmedItems: ReadonlyArray<PantryItem>,
  inStockItems: ReadonlyArray<PantryItem>,
  lowOrOutItems: ReadonlyArray<PantryItem>,
): ReadonlyArray<PantryItem> {
  if (stockFilter === 'low-out') {
    return lowOrOutItems;
  }
  return stockFilter === 'all' ? confirmedItems : inStockItems;
}

function filterVisiblePantryItems(
  zoneFilter: PantryZoneFilter,
  stockPool: ReadonlyArray<PantryItem>,
  needsReviewItems: ReadonlyArray<PantryItem>,
  pantrySearch: string | undefined,
): ReadonlyArray<PantryItem> {
  let base: ReadonlyArray<PantryItem>;
  if (zoneFilter === 'all') {
    base = stockPool;
  } else if (zoneFilter === 'review') {
    base = needsReviewItems;
  } else {
    base = stockPool.filter((item) => item.storage === zoneFilter);
  }
  const needle = (pantrySearch ?? '').trim().toLowerCase();
  if (!needle) {
    return base;
  }
  return base.filter(
    (item) =>
      item.displayName.toLowerCase().includes(needle) ||
      item.rawInput.toLowerCase().includes(needle),
  );
}

function computeZoneCounts(
  items: ReadonlyArray<PantryItem>,
): globalThis.Record<PantryStorage, number> {
  const counts: globalThis.Record<PantryStorage, number> = {
    freezer: 0,
    fridge: 0,
    pantry: 0,
    counter: 0,
  };
  for (const item of items) {
    counts[item.storage] += 1;
  }
  return counts;
}

function computeTodayMacros(meals: ReadonlyArray<MealLog>) {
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
  readonly pantryStockFilter?: PantryStockFilterType | undefined;
  readonly pantrySearch?: string | undefined;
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
  const inStockItems = confirmedItems.filter((item) => item.level !== 'out');
  const lowOrOutItems = confirmedItems.filter(
    (item) => item.level === 'low' || item.level === 'out',
  );
  const selectedDate = input.selectedDate || input.todayDate;
  const expiringSoonItems = inStockItems.filter((item) => isUseBySoon(item.useBy, selectedDate));
  const stockPool = resolveStockPool(
    input.pantryStockFilter ?? 'in-stock',
    confirmedItems,
    inStockItems,
    lowOrOutItems,
  );
  const zoneCounts = computeZoneCounts(stockPool);
  const visibleItems = filterVisiblePantryItems(
    input.zoneFilter,
    stockPool,
    needsReviewItems,
    input.pantrySearch,
  );

  const activeProfileId = resolveActiveProfileId(
    input.selectedProfileId,
    input.profiles,
    input.signedInHint,
  );
  const activeProfile =
    input.profiles.find((profile) => profile.id === activeProfileId) ?? input.profiles[0] ?? null;

  const todayCheckin =
    input.checkins.find(
      (entry) => entry.profileId === activeProfileId && entry.date === selectedDate,
    ) ?? null;

  const todayMeals = input.mealLogs.filter(
    (meal) => meal.profileId === activeProfileId && meal.date === selectedDate,
  );
  const todayMacros = computeTodayMacros(todayMeals);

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

  const mealPlanSlots = input.mealPlanSlots ?? [];
  const weekMealPlan = mealPlanSlots.filter(
    (slot) => slot.weekOf === input.weekOf && slot.mealSlot === 'dinner',
  );

  return {
    pantryItems: input.pantryItems,
    needsReviewItems,
    confirmedItems,
    inStockItems,
    lowOrOutItems,
    expiringSoonItems,
    visibleItems,
    weekMealPlan,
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
    mealPlanSlots,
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
