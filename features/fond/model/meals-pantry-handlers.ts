import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { RecipeMatch } from '@features/fond/model/catalog-types';
import type * as Messages from '@features/fond/model/fond-messages';
import type {
  FondModelType,
  PantryEditorDraft,
  ShoppingEditorDraft,
} from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TodayHandlers from '@features/fond/model/today-handlers';
import type {
  DailyCheckin,
  HouseholdProfile,
  MealLog,
  MealVote,
  PantryItem,
  ShoppingListItem,
} from '@repo/fond/contract/fond';
import type {
  MealPlanSlot,
  PersonalDailyVitals,
  PersonalWorkoutSession,
} from '@repo/fond/contract/personal';
import { AsyncResult } from 'effect/reactivity';

export type MealsPantryQuerySlice = {
  readonly pantry: AsyncResult.AsyncResult<ReadonlyArray<PantryItem>, unknown>;
  readonly profiles: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>;
  readonly checkins: AsyncResult.AsyncResult<ReadonlyArray<DailyCheckin>, unknown>;
  readonly mealVotes: AsyncResult.AsyncResult<ReadonlyArray<MealVote>, unknown>;
  readonly mealLogs: AsyncResult.AsyncResult<ReadonlyArray<MealLog>, unknown>;
  readonly shoppingList: AsyncResult.AsyncResult<ReadonlyArray<ShoppingListItem>, unknown>;
  readonly personalVitals: AsyncResult.AsyncResult<ReadonlyArray<PersonalDailyVitals>, unknown>;
  readonly personalWorkouts: AsyncResult.AsyncResult<
    ReadonlyArray<PersonalWorkoutSession>,
    unknown
  >;
  readonly mealPlan: AsyncResult.AsyncResult<ReadonlyArray<MealPlanSlot>, unknown>;
  readonly clock: AsyncResult.AsyncResult<
    { readonly todayDate: string; readonly weekOf: string },
    unknown
  >;
};

function matchesSearch(recipe: CatalogTypes.FondRecipe, needle: string): boolean {
  if (!needle) {
    return true;
  }
  if (
    recipe.name.toLowerCase().includes(needle) ||
    recipe.cuisine.toLowerCase().includes(needle) ||
    recipe.protein.toLowerCase().includes(needle)
  ) {
    return true;
  }
  return recipe.ingredients.some((ing) => ing.item.toLowerCase().includes(needle));
}

/** Filters recipes by search, readiness/vote tab, and optional avoid exclusion. */
export function filterRecipeMatches(
  state: FondViewState,
  ui: FondModelType['mealsUi'],
): ReadonlyArray<RecipeMatch> {
  const needle = ui.search.trim().toLowerCase();
  const avoids = state.activeProfile?.avoidList ?? [];
  const votedIds = new Set(
    state.weekVotes
      .filter((vote) => vote.vote === 'yes' || vote.vote === 'craving')
      .map((vote) => vote.recipeId),
  );
  return state.recipeMatches.filter((match) => {
    if (ui.hideAvoids && PantryState.recipeHasAvoid(match.recipe, avoids) !== null) {
      return false;
    }
    if (!matchesSearch(match.recipe, needle)) {
      return false;
    }
    if (ui.filter === 'ready') {
      return match.readyNow;
    }
    if (ui.filter === 'close') {
      return match.readyNow || match.almostReady;
    }
    if (ui.filter === 'voted') {
      return votedIds.has(match.recipe.id);
    }
    return true;
  });
}

function formatMissingIngredientLine(
  itemId: string,
  scaledAmount: number,
  unit: string,
  ingredientMap: ReadonlyMap<string, CatalogTypes.FondIngredient>,
): string {
  const ing = ingredientMap.get(itemId);
  const label = ing ? ing.name : itemId.replaceAll('-', ' ');
  const buyHint = ing?.buy?.label;
  if (buyHint) {
    return `${buyHint} ${label}`;
  }
  const rounded = Math.max(1, Math.round(scaledAmount * 10) / 10);
  return `${rounded} ${unit} ${label}`;
}

/** Formats unique shopping lines for a recipe's missing non-optional ingredients. */
export function buildMissingIngredientsRawText(
  catalog: FondModelType['catalog'],
  pantryItems: ReadonlyArray<PantryItem>,
  recipeId: string,
  servings: number,
): { readonly recipeName: string; readonly rawText: string; readonly count: number } | null {
  const recipe = catalog.recipes.find((entry) => entry.id === recipeId);
  if (!recipe) {
    return null;
  }
  const match = CatalogTypes.scoreRecipesAgainstPantry([recipe], pantryItems)[0];
  if (!match || match.missingItems.length === 0) {
    return { recipeName: recipe.name, rawText: '', count: 0 };
  }
  const missingSet = new Set(match.missingItems);
  const ingredientMap = new Map(catalog.ingredients.map((ing) => [ing.id, ing]));
  const ratio = Math.max(servings, 1) / Math.max(recipe.servings, 1);
  const lines = recipe.ingredients
    .filter((ing) => !ing.optional && missingSet.has(ing.item))
    .map((ing) =>
      formatMissingIngredientLine(ing.item, ing.amount * ratio, ing.unit, ingredientMap),
    );
  return { recipeName: recipe.name, rawText: lines.join(', '), count: lines.length };
}

/** Collects missing ingredients across all planned dinner slots and top voted recipes this week. */
export function buildPlannedMissingRawText(
  catalog: FondModelType['catalog'],
  pantryItems: ReadonlyArray<PantryItem>,
  mealPlan: ReadonlyArray<MealPlanSlot>,
  mealVotes: ReadonlyArray<MealVote>,
  weekOf: string,
): string {
  const targetRecipes = new Map<string, number>();
  for (const slot of mealPlan) {
    if (slot.weekOf === weekOf) {
      targetRecipes.set(slot.recipeId, Math.max(slot.servings, 1));
    }
  }
  for (const vote of mealVotes) {
    if (
      vote.weekOf === weekOf &&
      (vote.vote === 'yes' || vote.vote === 'craving') &&
      !targetRecipes.has(vote.recipeId)
    ) {
      const recipe = catalog.recipes.find((r) => r.id === vote.recipeId);
      targetRecipes.set(vote.recipeId, recipe?.servings ?? 2);
    }
  }
  const segments: string[] = [];
  for (const [recipeId, servings] of targetRecipes) {
    const built = buildMissingIngredientsRawText(catalog, pantryItems, recipeId, servings);
    if (built && built.rawText) {
      segments.push(built.rawText);
    }
  }
  return segments.join(', ');
}

export function buildLoggedCookedRecipe(
  spaceId: string,
  model: FondModelType,
  queries: MealsPantryQuerySlice,
  recipeId: string,
) {
  const recipe = model.catalog.recipes.find((entry) => entry.id === recipeId);
  if (!recipe) {
    return null;
  }
  const ctx = TodayHandlers.readDayVitalsContext(model, queries);
  const ingredientMap = new Map(model.catalog.ingredients.map((ing) => [ing.id, ing]));
  const macros = CatalogTypes.estimateRecipeMacros(recipe, ingredientMap);
  return {
    recipe,
    macros,
    action: {
      kind: 'log-meal' as const,
      spaceId,
      profileId: ctx.profileId,
      date: ctx.date,
      mealSlot: 'dinner' as const,
      title: recipe.name,
      notes: `${recipe.cuisine} · 1 serving from Fond recipe`,
      kcal: macros.kcal,
      proteinG: macros.protein,
      carbsG: macros.carbs,
      fatG: macros.fat,
      source: 'recipe' as const,
    },
  };
}

export function openPantryEditorDraft(
  queries: MealsPantryQuerySlice,
  id: string,
): PantryEditorDraft | null {
  const items = AsyncResult.isSuccess(queries.pantry) ? queries.pantry.value : [];
  const item = items.find((entry) => entry.id === id);
  if (!item) {
    return null;
  }
  return {
    id: item.id,
    displayName: item.displayName,
    amount: String(item.amount),
    unit: item.unit,
    storage: item.storage,
    level: item.level,
    useBy: item.useBy ?? '',
    error: null,
  };
}

export function validatePantryEditor(draft: PantryEditorDraft | null) {
  if (!draft) {
    return null;
  }
  const displayName = draft.displayName.trim();
  if (!displayName) {
    return { ok: false as const, error: 'Enter an item name before saving.' };
  }
  const amount = Number(draft.amount.trim());
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false as const, error: 'Enter a valid quantity greater than 0.' };
  }
  const unit = draft.unit.trim() || 'each';
  const useBy = draft.useBy.trim();
  if (useBy && !/^\d{4}-\d{2}-\d{2}$/u.test(useBy)) {
    return { ok: false as const, error: 'Use YYYY-MM-DD for use-by date or leave blank.' };
  }
  return {
    ok: true as const,
    action: {
      kind: 'update-pantry-item' as const,
      id: draft.id,
      displayName,
      amount: Math.round(amount * 100) / 100,
      unit,
      storage: draft.storage,
      level: draft.level,
      useBy: useBy || null,
    },
  };
}

export function openShoppingEditorDraft(
  queries: MealsPantryQuerySlice,
  id: string,
): ShoppingEditorDraft | null {
  const items = AsyncResult.isSuccess(queries.shoppingList) ? queries.shoppingList.value : [];
  const item = items.find((entry) => entry.id === id);
  if (!item) {
    return null;
  }
  return {
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    aisle: item.aisle,
    note: item.note,
    error: null,
  };
}

export function validateShoppingEditor(draft: ShoppingEditorDraft | null) {
  if (!draft) {
    return null;
  }
  const name = draft.name.trim();
  if (!name) {
    return { ok: false as const, error: 'Enter an item name before saving.' };
  }
  return {
    ok: true as const,
    action: {
      kind: 'update-shopping-item' as const,
      id: draft.id,
      name,
      quantity: draft.quantity.trim(),
      aisle: draft.aisle,
      note: draft.note.trim(),
    },
  };
}

export function findExistingVoteForProfile(
  queries: MealsPantryQuerySlice,
  weekOf: string,
  profileId: string,
  recipeId: string,
): MealVote | null {
  const votes = AsyncResult.isSuccess(queries.mealVotes) ? queries.mealVotes.value : [];
  return (
    votes.find(
      (vote) =>
        vote.weekOf === weekOf && vote.profileId === profileId && vote.recipeId === recipeId,
    ) ?? null
  );
}

export type PantryFieldName =
  (typeof Messages.FondMessage.cases.UpdatedPantryEditorField.Type)['field'];
export type ShoppingFieldName =
  (typeof Messages.FondMessage.cases.UpdatedShoppingEditorField.Type)['field'];
