import type { PantryItem, PantryMatchStatus, PantryStorage } from '@repo/fond/contract/fond';
import * as Matcher from '@repo/fond/service/pantry-matcher';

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

function parseSingleLine(
  rawLine: string,
  ingredients: ReadonlyArray<FondIngredient>,
  concepts: ReadonlyArray<FondConcept>,
): ParsedPantryLine {
  const extracted = Matcher.extractLine(rawLine);
  const best = Matcher.findBestCandidate(extracted.cleaned, ingredients, concepts);
  const fallbackStorage = Matcher.inferDefaultStorage(extracted.cleaned, extracted.explicitStorage);

  if (best !== null && !best.conflicted && best.score >= 0.85) {
    const useDefaultBuy = extracted.unit === 'each' && extracted.amount === 1;
    return {
      rawInput: extracted.raw,
      itemId: best.ingredient.id,
      displayName: best.ingredient.name,
      storage: extracted.explicitStorage ?? best.ingredient.storage,
      amount: useDefaultBuy && best.ingredient.buy ? best.ingredient.buy.amount : extracted.amount,
      unit: useDefaultBuy ? best.ingredient.unit : extracted.unit,
      matchStatus: 'verified',
      suggestedItemId: null,
      suggestedName: null,
      confidence: Number(best.score.toFixed(2)),
    };
  }

  const customId = `custom:${Matcher.slugify(extracted.cleaned)}`;
  const displayName = Matcher.formatDisplayName(extracted.cleaned);
  if (best !== null && best.score >= 0.55) {
    return {
      rawInput: extracted.raw,
      itemId: customId,
      displayName,
      storage: fallbackStorage,
      amount: extracted.amount,
      unit: extracted.unit,
      matchStatus: 'needs-review',
      suggestedItemId: best.ingredient.id,
      suggestedName: best.ingredient.name,
      confidence: Number(best.score.toFixed(2)),
    };
  }

  return {
    rawInput: extracted.raw,
    itemId: customId,
    displayName,
    storage: fallbackStorage,
    amount: extracted.amount,
    unit: extracted.unit,
    matchStatus: 'custom',
    suggestedItemId: null,
    suggestedName: null,
    confidence: null,
  };
}

/** Parses free-text pantry lines into structured pantry items with anti-false-positive verification. */
export function parsePantryLines(
  rawText: string,
  ingredients: ReadonlyArray<FondIngredient>,
  concepts: ReadonlyArray<FondConcept>,
): ReadonlyArray<ParsedPantryLine> {
  return Matcher.splitPantryInput(rawText).map((line) =>
    parseSingleLine(line, ingredients, concepts),
  );
}

/** Scores and ranks recipes against currently available pantry items (excluding items at level 'out'). */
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
