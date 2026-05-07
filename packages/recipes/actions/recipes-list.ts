import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient, type DatabaseClient } from "@repo/database/client";
import {
  listRecipesForHousehold,
  type RecipePersistenceRow,
} from "@repo/database/queries/create-recipe";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { RecipesListInput } from "@repo/recipes/contracts/recipes-list-input";
import type { RecipesListResult } from "@repo/recipes/contracts/recipes-list-result";

export interface CreateRecipesListActionOptions {
  readonly connectionString?: string;
  readonly listRecipesForHousehold?: (
    db: DatabaseClient["db"] | undefined,
    householdId: string,
  ) => Promise<readonly RecipePersistenceRow[]>;
}

const actionName = "recipes.list" as const;
const defaultLimit = 10;
const maxLimit = 50;

const parseLimit = (value: unknown): number => {
  if (value === undefined) return defaultLimit;
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > maxLimit) {
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.list.invalid_input",
      title: "Invalid recipes list input.",
      detail: `limit must be an integer between 1 and ${maxLimit}.`,
    });
  }
  return value as number;
};

const loadRows = (options: CreateRecipesListActionOptions, householdId: string) =>
  Effect.tryPromise({
    try: async () => {
      if (options.listRecipesForHousehold) {
        return options.listRecipesForHousehold(undefined, householdId);
      }
      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });
      try {
        return await listRecipesForHousehold(client.db, householdId);
      } finally {
        await client.close();
      }
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "recipes.list.persistence_failed",
        title: "Could not list recipes.",
        cause,
      }),
  });

const toResultRecipe = (row: RecipePersistenceRow): RecipesListResult["recipes"][number] => ({
  id: row.id,
  householdId: row.householdId,
  name: row.name,
  description: row.description,
  ingredientCount: row.ingredients.length,
  stepCount: row.steps.length,
  source: row.source,
  createdAt: row.createdAt.toISOString(),
});

export const createRecipesListAction = (options: CreateRecipesListActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as RecipesListInput,
    output: {} as RecipesListResult,
    handler: (input) =>
      Effect.gen(function* () {
        const limit = parseLimit((input as unknown as Record<string, unknown>).limit);
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        const rows = yield* loadRows(options, household.householdId);
        const recipes = [...rows]
          .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
          .slice(0, limit)
          .map(toResultRecipe);

        return {
          recipes,
          provenance: { actionName, actorId: actor.id, householdId: household.householdId },
        };
      }),
  });

export const recipesList = createRecipesListAction();
