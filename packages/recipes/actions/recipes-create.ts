import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import {
  createPostgresRecipeStore,
  type CreateRecipeInput,
  type RecipeStore,
} from "@repo/recipes/persistence/recipe-store";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { RecipesCreateInput } from "@repo/recipes/contracts/recipes-create-input";
import type { RecipesCreateResult } from "@repo/recipes/contracts/recipes-create-result";

export interface CreateRecipesCreateActionOptions {
  readonly connectionString?: string;
  readonly store?: Pick<RecipeStore, "createRecipe">;
}

const actionName = "recipes.create" as const;

const cleanText = (value: unknown, fieldName: string): string => {
  if (typeof value !== "string")
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.create.invalid_input",
      title: "Invalid recipe input.",
      detail: `${fieldName} must be a string.`,
    });
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length === 0)
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.create.invalid_input",
      title: "Invalid recipe input.",
      detail: `${fieldName} cannot be blank.`,
    });
  return cleaned;
};

const optionalText = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string")
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.create.invalid_input",
      title: "Invalid recipe input.",
      detail: "description must be a string.",
    });
  const cleaned = value.trim().replace(/\s+/g, " ");
  return cleaned.length === 0 ? null : cleaned;
};

const stringList = (value: unknown, fieldName: string): string[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string"))
    throw createApplicationProblemError({
      category: "input",
      code: "recipes.create.invalid_input",
      title: "Invalid recipe input.",
      detail: `${fieldName} must be an array of strings.`,
    });
  return value.map((item) => item.trim().replace(/\s+/g, " ")).filter((item) => item.length > 0);
};

const persist = (options: CreateRecipesCreateActionOptions, input: CreateRecipeInput) =>
  Effect.tryPromise({
    try: async () => {
      const store =
        options.store ?? createPostgresRecipeStore({ connectionString: options.connectionString });
      return store.createRecipe(input);
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "recipes.create.persistence_failed",
        title: "Could not create recipe.",
        cause,
      }),
  });

export const createRecipesCreateAction = (options: CreateRecipesCreateActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as RecipesCreateInput,
    output: {} as RecipesCreateResult,
    handler: (input) =>
      Effect.gen(function* () {
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        const row = yield* persist(options, {
          householdId: household.householdId,
          createdByUserId: actor.kind === "user" ? actor.id : null,
          actorId: actor.id,
          name: cleanText((input as unknown as Record<string, unknown>).name, "name"),
          description: optionalText(
            (input as unknown as Record<string, unknown>).description ??
              (input as unknown as Record<string, unknown>).notes,
          ),
          ingredients: stringList(
            (input as unknown as Record<string, unknown>).ingredients,
            "ingredients",
          ),
          steps: stringList((input as unknown as Record<string, unknown>).steps, "steps"),
          source: "cli",
        });
        return {
          recipe: {
            id: row.id,
            householdId: row.householdId,
            name: row.name,
            description: row.description,
            ingredientCount: row.ingredients.length,
            stepCount: row.steps.length,
            source: row.source,
            replayed: row.replayed ?? false,
          },
          provenance: { actionName, actorId: actor.id, householdId: household.householdId },
        };
      }),
  });

export const recipesCreate = createRecipesCreateAction();
