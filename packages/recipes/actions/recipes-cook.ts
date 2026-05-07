import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient, type DatabaseClient } from "@repo/database/client";
import {
  findRecipeForHouseholdByName,
  type RecipePersistenceRow,
} from "@repo/database/queries/create-recipe";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { RecipesCookInput } from "@repo/recipes/contracts/recipes-cook-input";
import type { RecipesCookResult } from "@repo/recipes/contracts/recipes-cook-result";

export interface CreateRecipesCookActionOptions {
  readonly connectionString?: string;
  readonly findRecipeForHouseholdByName?: (
    db: DatabaseClient["db"] | undefined,
    householdId: string,
    name: string,
  ) => Promise<RecipePersistenceRow | null>;
}

const actionName = "recipes.cook" as const;

const deferredBecause = [
  "No pantry matching happened in this slice.",
  "No grocery list generation happened in this slice.",
  "No timers or cooking-session tracking happened in this slice.",
  "No recipe generation happened in this slice.",
] as const;

const cleanText = (value: unknown, fieldName: string): string => {
  if (typeof value !== "string")
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.cook.invalid_input",
      title: "Invalid recipe cook input.",
      detail: `${fieldName} must be a string.`,
    });
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length === 0)
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.cook.invalid_input",
      title: "Invalid recipe cook input.",
      detail: `${fieldName} cannot be blank.`,
    });
  return cleaned;
};

const loadRow = (options: CreateRecipesCookActionOptions, householdId: string, name: string) =>
  Effect.tryPromise({
    try: async () => {
      if (options.findRecipeForHouseholdByName) {
        return options.findRecipeForHouseholdByName(undefined, householdId, name);
      }
      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });
      try {
        return await findRecipeForHouseholdByName(client.db, householdId, name);
      } finally {
        await client.close();
      }
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "recipes.cook.persistence_failed",
        title: "Could not cook recipe.",
        cause,
      }),
  });

const toCookCard = (
  row: RecipePersistenceRow,
  actorId: string,
  householdId: string,
): RecipesCookResult => {
  const prepChecklist = row.ingredients.map((text, index) => ({ position: index + 1, text }));
  const cookSteps = row.steps.map((text, index) => ({ position: index + 1, text }));
  const prepLabel = prepChecklist.length === 1 ? "prep item" : "prep items";
  const stepLabel = cookSteps.length === 1 ? "cooking step" : "cooking steps";

  return {
    recipe: {
      id: row.id,
      householdId: row.householdId,
      name: row.name,
      description: row.description,
      source: row.source,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    prepChecklist,
    cookSteps,
    summary: `${prepChecklist.length} ${prepLabel}, ${cookSteps.length} ${stepLabel}`,
    deferredBecause,
    provenance: { actionName, actorId, householdId },
  };
};

export const createRecipesCookAction = (options: CreateRecipesCookActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as RecipesCookInput,
    output: {} as RecipesCookResult,
    handler: (input) =>
      Effect.gen(function* () {
        const name = cleanText((input as unknown as Record<string, unknown>).name, "name");
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        const row = yield* loadRow(options, household.householdId, name);
        if (!row) {
          return yield* Effect.fail(
            createApplicationProblemError({
              category: "domain",
              code: "recipes.cook.not_found",
              title: "Recipe was not found.",
              detail: "Recipe was not found in the selected household.",
            }),
          );
        }

        return toCookCard(row, actor.id, household.householdId);
      }),
  });

export const recipesCook = createRecipesCookAction();
