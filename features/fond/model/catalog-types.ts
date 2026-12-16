import type { PantryItem, PantryMatchStatus, PantryStorage } from '@repo/fond/contract/fond';

export type FondIngredientMacros = {
  readonly kcal: number;
  readonly protein: number;
  readonly carbs: number;
  readonly fat: number;
  readonly fiber: number;
};

export type FondIngredientBuy = {
  readonly amount: number;
  readonly label: string;
};

export type FondIngredient = {
  readonly id: string;
  readonly name: string;
  readonly aliases: ReadonlyArray<string>;
  readonly tags: ReadonlyArray<string>;
  readonly section: string;
  readonly shelf: string;
  readonly storage: PantryStorage;
  readonly unit: string;
  readonly staple?: boolean;
  readonly buy?: FondIngredientBuy;
  readonly per_100g: FondIngredientMacros;
};

export type FondConcept = {
  readonly id: string;
  readonly name: string;
  readonly aliases: ReadonlyArray<string>;
  readonly default: string;
  readonly members: ReadonlyArray<string>;
};

export type FondRecipeIngredient = {
  readonly item: string;
  readonly amount: number;
  readonly unit: string;
  readonly optional?: boolean;
};

export type FondRecipe = {
  readonly id: string;
  readonly name: string;
  readonly servings: number;
  readonly minutes: { readonly active: number; readonly total: number };
  readonly meals: ReadonlyArray<string>;
  readonly cuisine: string;
  readonly protein: string;
  readonly keeps_days: number;
  readonly equipment: ReadonlyArray<string>;
  readonly ingredients: ReadonlyArray<FondRecipeIngredient>;
  readonly steps: ReadonlyArray<string>;
  readonly notes?: string;
};

export type FondProgramDay = {
  readonly id: string;
  readonly name: string;
  readonly weekday: string;
  readonly kind: string;
  readonly optional?: boolean;
};

export type FondProgram = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly training_days: ReadonlyArray<string>;
  readonly zone2_days: ReadonlyArray<string>;
  readonly schedule: Readonly<globalThis.Record<string, string>>;
  readonly days: Readonly<globalThis.Record<string, FondProgramDay>>;
};

export type FondPantrySnapshotLot = {
  readonly id: number;
  readonly item: string;
  readonly amount: number;
  readonly storage: PantryStorage;
  readonly raw: string;
  readonly use_by: string | null;
  readonly added?: string;
};

export type FondProfileSnapshot = {
  readonly id: string;
  readonly name: string;
  readonly role: 'owner' | 'member';
  readonly avatar_color?: string;
  readonly initials: string;
  readonly setup_complete: boolean;
  readonly blueprint: {
    readonly phase: 'cut' | 'recomp' | 'bulk' | 'maintain';
    readonly steps_daily: number;
  };
  readonly nutrition: {
    readonly targets: {
      readonly kcal: number;
      readonly protein: number;
      readonly carbs: number;
      readonly fat: number;
    };
    readonly training_day_targets?: { readonly kcal: number };
    readonly rest_day_targets?: { readonly kcal: number };
    readonly avoid: ReadonlyArray<string>;
  };
  readonly fitness: { readonly program_id: string };
};

export type FondCatalogPayload = {
  readonly ingredients: ReadonlyArray<FondIngredient>;
  readonly concepts: ReadonlyArray<FondConcept>;
  readonly recipes: ReadonlyArray<FondRecipe>;
  readonly programs: ReadonlyArray<FondProgram>;
  readonly shelfLife: Readonly<globalThis.Record<string, unknown>>;
  readonly pantrySnapshot: ReadonlyArray<FondPantrySnapshotLot>;
  readonly profilesSnapshot: ReadonlyArray<FondProfileSnapshot>;
};

export type ParsedPantryLine = {
  readonly rawInput: string;
  readonly itemId: string;
  readonly displayName: string;
  readonly storage: PantryStorage;
  readonly amount: number;
  readonly unit: string;
  readonly matchStatus: PantryMatchStatus;
  readonly suggestedItemId: string | null;
  readonly suggestedName: string | null;
  readonly confidence: number | null;
};

export type RecipeMatch = {
  readonly recipe: FondRecipe;
  readonly haveCount: number;
  readonly missingCount: number;
  readonly totalRequired: number;
  readonly coverage: number;
  readonly haveItems: ReadonlyArray<string>;
  readonly missingItems: ReadonlyArray<string>;
  readonly readyNow: boolean;
  readonly almostReady: boolean;
};

export const FALLBACK_CATALOG: FondCatalogPayload = {
  ingredients: [
    {
      id: 'chicken-breast',
      name: 'Chicken breast',
      aliases: ['chicken breasts', 'boneless skinless chicken breast'],
      tags: ['poultry'],
      section: 'Meat',
      shelf: 'poultry',
      storage: 'fridge',
      unit: 'g',
      buy: { amount: 680, label: '1.5 lb' },
      per_100g: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
    },
    {
      id: 'ground-turkey',
      name: 'Ground turkey',
      aliases: ['lean ground turkey'],
      tags: ['poultry'],
      section: 'Meat',
      shelf: 'poultry',
      storage: 'fridge',
      unit: 'g',
      buy: { amount: 454, label: '1 lb' },
      per_100g: { kcal: 149, protein: 22, carbs: 0, fat: 7, fiber: 0 },
    },
    {
      id: 'flour-tortilla',
      name: 'Flour tortilla',
      aliases: ['flour tortillas', 'tortillas'],
      tags: ['grain'],
      section: 'Bakery',
      shelf: 'bread',
      storage: 'pantry',
      unit: 'each',
      buy: { amount: 10, label: '1 pack' },
      per_100g: { kcal: 300, protein: 8, carbs: 50, fat: 7, fiber: 2 },
    },
    {
      id: 'frozen-corn',
      name: 'Frozen corn',
      aliases: ['corn kernels', 'sweet corn'],
      tags: ['vegetable'],
      section: 'Frozen',
      shelf: 'frozen',
      storage: 'freezer',
      unit: 'g',
      buy: { amount: 340, label: '12 oz' },
      per_100g: { kcal: 86, protein: 3.2, carbs: 19, fat: 1.2, fiber: 2.7 },
    },
  ],
  concepts: [],
  recipes: [],
  programs: [],
  shelfLife: {},
  pantrySnapshot: [],
  profilesSnapshot: [],
};

const UNIT_TO_GRAMS: Readonly<globalThis.Record<string, number>> = {
  g: 1,
  kg: 1000,
  oz: 28.35,
  lb: 453.6,
  ml: 1,
  l: 1000,
  cup: 160,
  tbsp: 15,
  tsp: 5,
  each: 80,
};

/** Estimates per-serving calories and macro grams from ingredient nutrition tables. */
export function estimateRecipeMacros(
  recipe: FondRecipe,
  ingredientMap: ReadonlyMap<string, FondIngredient>,
): {
  readonly kcal: number;
  readonly protein: number;
  readonly carbs: number;
  readonly fat: number;
} {
  let totalKcal = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;

  for (const ing of recipe.ingredients) {
    const found = ingredientMap.get(ing.item);
    if (!found) {
      continue;
    }
    const grams = ing.amount * (UNIT_TO_GRAMS[ing.unit.toLowerCase()] ?? 100);
    totalKcal += (found.per_100g.kcal * grams) / 100;
    totalProtein += (found.per_100g.protein * grams) / 100;
    totalCarbs += (found.per_100g.carbs * grams) / 100;
    totalFat += (found.per_100g.fat * grams) / 100;
  }

  const servings = Math.max(recipe.servings, 1);
  return {
    kcal: Math.round(totalKcal / servings),
    protein: Math.round(totalProtein / servings),
    carbs: Math.round(totalCarbs / servings),
    fat: Math.round(totalFat / servings),
  };
}

/** Scores and ranks recipes against available pantry items (excluding items at level 'out'). */
export function scoreRecipesAgainstPantry(
  recipes: ReadonlyArray<FondRecipe>,
  pantryItems: ReadonlyArray<PantryItem>,
): ReadonlyArray<RecipeMatch> {
  const available = new Set<string>();
  for (const item of pantryItems) {
    if (item.level === 'out') {
      continue;
    }
    available.add(item.itemId);
    available.add(
      item.itemId.startsWith('frozen-')
        ? item.itemId.slice('frozen-'.length)
        : `frozen-${item.itemId}`,
    );
  }

  const scored: RecipeMatch[] = recipes.map((recipe) => {
    const required = recipe.ingredients.filter((ing) => !ing.optional);
    const haveItems = required.filter((ing) => available.has(ing.item)).map((ing) => ing.item);
    const missingItems = required.filter((ing) => !available.has(ing.item)).map((ing) => ing.item);
    const totalRequired = haveItems.length + missingItems.length;
    const coverage =
      totalRequired === 0 ? 1 : Number((haveItems.length / totalRequired).toFixed(3));
    return {
      recipe,
      haveCount: haveItems.length,
      missingCount: missingItems.length,
      totalRequired,
      coverage,
      haveItems,
      missingItems,
      readyNow: missingItems.length === 0,
      almostReady: missingItems.length >= 1 && missingItems.length <= 2,
    };
  });

  return scored.toSorted((left, right) => {
    if (left.readyNow !== right.readyNow) {
      return left.readyNow ? -1 : 1;
    }
    if (left.almostReady !== right.almostReady) {
      return left.almostReady ? -1 : 1;
    }
    if (left.missingCount !== right.missingCount) {
      return left.missingCount - right.missingCount;
    }
    if (left.coverage !== right.coverage) {
      return right.coverage - left.coverage;
    }
    if (left.haveCount !== right.haveCount) {
      return right.haveCount - left.haveCount;
    }
    return left.recipe.name.localeCompare(right.recipe.name);
  });
}

export function isFondCatalogPayload(value: unknown): value is FondCatalogPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return (
    'ingredients' in value &&
    'concepts' in value &&
    'recipes' in value &&
    'programs' in value &&
    globalThis.Array.isArray(value.ingredients) &&
    globalThis.Array.isArray(value.concepts) &&
    globalThis.Array.isArray(value.recipes) &&
    globalThis.Array.isArray(value.programs)
  );
}
