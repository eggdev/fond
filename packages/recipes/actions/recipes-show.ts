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
import type { RecipesShowInput } from "@repo/recipes/contracts/recipes-show-input";
import type { RecipesShowResult } from "@repo/recipes/contracts/recipes-show-result";

export interface CreateRecipesShowActionOptions {
  readonly connectionString?: string;
  readonly findRecipeForHouseholdByName?: (
    db: DatabaseClient["db"] | undefined,
    householdId: string,
    name: string,
  ) => Promise<RecipePersistenceRow | null>;
}

const actionName = "recipes.show" as const;

const cleanText = (value: unknown, fieldName: string): string => {
  if (typeof value !== "string")
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.show.invalid_input",
      title: "Invalid recipe show input.",
      detail: `${fieldName} must be a string.`,
    });
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length === 0)
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.show.invalid_input",
      title: "Invalid recipe show input.",
      detail: `${fieldName} cannot be blank.`,
    });
  return cleaned;
};

const loadRow = (options: CreateRecipesShowActionOptions, householdId: string, name: string) =>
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
        code: "recipes.show.persistence_failed",
        title: "Could not show recipe.",
        cause,
      }),
  });

const toResultRecipe = (row: RecipePersistenceRow): RecipesShowResult["recipe"] => ({
  id: row.id,
  householdId: row.householdId,
  name: row.name,
  description: row.description,
  ingredients: row.ingredients,
  steps: row.steps,
  source: row.source,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export const createRecipesShowAction = (options: CreateRecipesShowActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as RecipesShowInput,
    output: {} as RecipesShowResult,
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
              code: "recipes.show.not_found",
              title: "Recipe was not found.",
              detail: "Recipe was not found in the selected household.",
            }),
          );
        }

        return {
          recipe: toResultRecipe(row),
          provenance: { actionName, actorId: actor.id, householdId: household.householdId },
        };
      }),
  });

export const recipesShow = createRecipesShowAction();
