import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient, type DatabaseClient } from "@repo/database/client";
import {
  findRecipeAndActivePantryForHouseholdByName,
  type RecipePantryCheckItemPersistenceRow,
  type RecipePantryCheckPersistenceResult,
  type RecipePersistenceRow,
} from "@repo/database/queries/create-recipe";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { RecipesCheckInput } from "@repo/recipes/contracts/recipes-check-input";
import type { RecipesCheckResult } from "@repo/recipes/contracts/recipes-check-result";

export interface CreateRecipesCheckActionOptions {
  readonly connectionString?: string;
  readonly findRecipeForHouseholdByName?: (
    db: DatabaseClient["db"] | undefined,
    householdId: string,
    name: string,
  ) => Promise<RecipePersistenceRow | null>;
  readonly listPantryContents?: (
    db: DatabaseClient["db"] | undefined,
    input: { readonly householdId: string },
  ) => Promise<readonly RecipePantryCheckItemPersistenceRow[]>;
}

const actionName = "recipes.check" as const;

const deferredBecause = [
  "No grocery list generation happened in this slice.",
  "No shopping suggestion happened in this slice.",
  "No pantry decrement or use happened in this slice.",
  "No fuzzy ingredient parsing or matching happened in this slice.",
  "No recipe generation happened in this slice.",
  "No timers or cooking-session tracking happened in this slice.",
] as const;

const cleanText = (value: unknown, fieldName: string): string => {
  if (typeof value !== "string")
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.check.invalid_input",
      title: "Invalid recipe check input.",
      detail: `${fieldName} must be a string.`,
    });
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length === 0)
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.check.invalid_input",
      title: "Invalid recipe check input.",
      detail: `${fieldName} cannot be blank.`,
    });
  return cleaned;
};

const normalizeIngredientName = (value: string): string =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

const loadRows = (options: CreateRecipesCheckActionOptions, householdId: string, name: string) =>
  Effect.tryPromise({
    try: async (): Promise<RecipePantryCheckPersistenceResult> => {
      if (options.findRecipeForHouseholdByName && options.listPantryContents) {
        const recipe = await options.findRecipeForHouseholdByName(undefined, householdId, name);
        if (!recipe) return { recipe, pantry: [] };
        const pantry = await options.listPantryContents(undefined, { householdId });
        return { recipe, pantry };
      }
      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });
      try {
        return await findRecipeAndActivePantryForHouseholdByName(client.db, householdId, name);
      } finally {
        await client.close();
      }
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "recipes.check.persistence_failed",
        title: "Could not check recipe pantry coverage.",
        cause,
      }),
  });

const toRecipe = (row: RecipePersistenceRow): RecipesCheckResult["recipe"] => ({
  id: row.id,
  householdId: row.householdId,
  name: row.name,
  description: row.description,
  source: row.source,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toPantryMatch = (row: RecipePantryCheckItemPersistenceRow) => ({
  id: row.id,
  name: row.name,
  quantityEstimate: row.quantityEstimate,
  confidence: row.confidence,
  estimatedExpirationAt: row.estimatedExpirationAt?.toISOString() ?? null,
});

const toCheckCard = (
  row: RecipePersistenceRow,
  pantry: readonly RecipePantryCheckItemPersistenceRow[],
  actorId: string,
  householdId: string,
): RecipesCheckResult => {
  const pantryByNormalizedName = new Map(pantry.map((item) => [item.normalizedName, item]));
  const ingredients = row.ingredients.map((text, index) => {
    const matched = pantryByNormalizedName.get(normalizeIngredientName(text));
    return matched
      ? {
          position: index + 1,
          text,
          status: "in_pantry" as const,
          matchedPantryItem: toPantryMatch(matched),
        }
      : { position: index + 1, text, status: "missing" as const };
  });
  const inPantryCount = ingredients.filter((item) => item.status === "in_pantry").length;
  const missingCount = ingredients.length - inPantryCount;
  const summary =
    ingredients.length === 0
      ? "No saved ingredient strings to check."
      : `${inPantryCount} in pantry, ${missingCount} missing`;

  return {
    recipe: toRecipe(row),
    ingredients,
    summary,
    coverage: { ingredientCount: ingredients.length, inPantryCount, missingCount },
    deferredBecause,
    provenance: { actionName, actorId, householdId },
  };
};

export const createRecipesCheckAction = (options: CreateRecipesCheckActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as RecipesCheckInput,
    output: {} as RecipesCheckResult,
    handler: (input) =>
      Effect.gen(function* () {
        const name = cleanText((input as unknown as Record<string, unknown>).name, "name");
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        const { recipe, pantry } = yield* loadRows(options, household.householdId, name);
        if (!recipe) {
          return yield* Effect.fail(
            createApplicationProblemError({
              category: "domain",
              code: "recipes.check.not_found",
              title: "Recipe was not found.",
              detail: "Recipe was not found in the selected household.",
            }),
          );
        }

        return toCheckCard(recipe, pantry, actor.id, household.householdId);
      }),
  });

export const recipesCheck = createRecipesCheckAction();
