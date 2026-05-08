import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import { createRecipesCheckAction } from "@repo/recipes/actions/recipes-check";
import type { RecipesCheckInput } from "@repo/recipes/contracts/recipes-check-input";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";

const recipeRow = (overrides: { readonly ingredients?: readonly string[] } = {}) => ({
  id: "recipe-1",
  householdId: "household-1",
  createdByUserId: "user-1",
  createdByActorId: "user-1",
  name: "Soy-Garlic Salmon Bowl",
  normalizedName: "soy-garlic salmon bowl",
  description: "Simple weeknight bowl for salmon, rice, and vegetables.",
  ingredients: overrides.ingredients ?? ["salmon fillet", "cooked rice", "soy sauce"],
  steps: ["Season salmon.", "Cook salmon and serve over rice."],
  source: "cli",
  createdAt: new Date("2026-05-07T12:00:00.000Z"),
  updatedAt: new Date("2026-05-07T12:30:00.000Z"),
});

const pantryRow = (overrides: {
  readonly id: string;
  readonly name: string;
  readonly normalizedName?: string;
}) => ({
  id: overrides.id,
  householdId: "household-1",
  name: overrides.name,
  normalizedName: overrides.normalizedName ?? overrides.name,
  category: null,
  quantityEstimate: "some",
  confidence: 1,
  source: "cli",
  eventTime: new Date("2026-05-07T12:00:00.000Z"),
  estimatedExpirationAt: null,
  insertedAt: new Date("2026-05-07T12:00:00.000Z"),
  correlationId: "corr",
  interactionId: null,
  removedAt: null,
  removedSource: null,
  removedCorrelationId: null,
  removedInteractionId: null,
});

const invoke = (
  input: RecipesCheckInput,
  options: {
    readonly authenticated?: boolean;
    readonly household?: boolean;
    readonly found?: boolean;
    readonly ingredients?: readonly string[];
    readonly pantry?: readonly ReturnType<typeof pantryRow>[];
  } = {},
) => {
  const recipeCalls: { householdId: string; name: string }[] = [];
  const pantryCalls: { householdId: string }[] = [];
  const action = createRecipesCheckAction({
    store: {
      findRecipeAndActivePantryForHouseholdByName: async (householdId, name) => {
        recipeCalls.push({ householdId, name });
        const recipe =
          options.found === false ? null : recipeRow({ ingredients: options.ingredients });
        if (!recipe) return { recipe, pantry: [] };
        pantryCalls.push({ householdId });
        return {
          recipe,
          pantry: options.pantry ?? [
            pantryRow({ id: "pantry-1", name: "salmon fillet" }),
            pantryRow({ id: "pantry-2", name: "cooked rice" }),
          ],
        };
      },
    },
  });
  const intent = createActionIntent({
    name: action.name,
    input,
    mode: "invoke",
    surface: "cli",
    source: "test",
    idempotencyKey: "recipes-check-test",
    correlationId: "corr",
    requestedAt: "2026-05-07T12:00:00.000Z",
  });
  const authenticated = options.authenticated ?? true;
  const hasHousehold = options.household ?? true;
  const context = createActionContext({
    actor: authenticated ? { id: "user-1", kind: "user" } : { id: "anonymous", kind: "anonymous" },
    auth: authenticated
      ? {
          authenticated: true,
          claims: {},
          provider: "test",
          ...(hasHousehold
            ? { household: { householdId: "household-1", role: "owner" as const } }
            : {}),
        }
      : { authenticated: false, claims: {}, provider: "test" },
    clock: { now: () => new Date("2026-05-07T12:00:00.000Z") },
    emit: () => Effect.void,
    intent,
    logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
    request: {
      id: "req",
      correlationId: "corr",
      surface: "cli",
      source: "test",
      receivedAt: intent.requestedAt,
    },
    tracer: { span: (_name, effect) => effect },
  });
  return {
    pantryCalls,
    recipeCalls,
    result: Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
  };
};

describe("recipes.check", () => {
  test("fails closed before persistence without authenticated household context", async () => {
    const anonymous = invoke({ name: "Soy-Garlic Salmon Bowl" }, { authenticated: false });
    await expect(anonymous.result).rejects.toThrow();
    expect(anonymous.recipeCalls).toEqual([]);
    expect(anonymous.pantryCalls).toEqual([]);

    const noHousehold = invoke({ name: "Soy-Garlic Salmon Bowl" }, { household: false });
    await expect(noHousehold.result).rejects.toThrow();
    expect(noHousehold.recipeCalls).toEqual([]);
    expect(noHousehold.pantryCalls).toEqual([]);
  });

  test("loads recipe and active pantry rows from selected household and exact-matches normalized ingredient strings", async () => {
    const { pantryCalls, recipeCalls, result } = invoke({ name: "  Soy-Garlic   Salmon Bowl  " });

    await expect(result).resolves.toEqual({
      recipe: {
        id: "recipe-1",
        householdId: "household-1",
        name: "Soy-Garlic Salmon Bowl",
        description: "Simple weeknight bowl for salmon, rice, and vegetables.",
        source: "cli",
        createdAt: "2026-05-07T12:00:00.000Z",
        updatedAt: "2026-05-07T12:30:00.000Z",
      },
      ingredients: [
        {
          position: 1,
          text: "salmon fillet",
          status: "in_pantry",
          matchedPantryItem: {
            id: "pantry-1",
            name: "salmon fillet",
            quantityEstimate: "some",
            confidence: 1,
            estimatedExpirationAt: null,
          },
        },
        {
          position: 2,
          text: "cooked rice",
          status: "in_pantry",
          matchedPantryItem: {
            id: "pantry-2",
            name: "cooked rice",
            quantityEstimate: "some",
            confidence: 1,
            estimatedExpirationAt: null,
          },
        },
        { position: 3, text: "soy sauce", status: "missing" },
      ],
      summary: "2 in pantry, 1 missing",
      coverage: { ingredientCount: 3, inPantryCount: 2, missingCount: 1 },
      deferredBecause: [
        "No grocery list generation happened in this slice.",
        "No shopping suggestion happened in this slice.",
        "No pantry decrement or use happened in this slice.",
        "No fuzzy ingredient parsing or matching happened in this slice.",
        "No recipe generation happened in this slice.",
        "No timers or cooking-session tracking happened in this slice.",
      ],
      provenance: { actionName: "recipes.check", actorId: "user-1", householdId: "household-1" },
    });
    expect(recipeCalls).toEqual([{ householdId: "household-1", name: "Soy-Garlic Salmon Bowl" }]);
    expect(pantryCalls).toEqual([{ householdId: "household-1" }]);
  });

  test("does not fuzzy-match ingredient strings to different pantry item names", async () => {
    const { result } = invoke(
      { name: "Soy-Garlic Salmon Bowl" },
      { pantry: [pantryRow({ id: "pantry-1", name: "low sodium soy sauce" })] },
    );

    await expect(result).resolves.toMatchObject({
      ingredients: [
        { position: 1, text: "salmon fillet", status: "missing" },
        { position: 2, text: "cooked rice", status: "missing" },
        { position: 3, text: "soy sauce", status: "missing" },
      ],
      coverage: { ingredientCount: 3, inPantryCount: 0, missingCount: 3 },
    });
  });

  test("returns typed not-found before loading pantry rows for a missing household recipe", async () => {
    const { pantryCalls, recipeCalls, result } = invoke({ name: "Salmon" }, { found: false });

    await expect(result).rejects.toThrow();
    expect(recipeCalls).toEqual([{ householdId: "household-1", name: "Salmon" }]);
    expect(pantryCalls).toEqual([]);
  });

  test("rejects blank names before persistence", async () => {
    const { pantryCalls, recipeCalls, result } = invoke({ name: "   " });

    await expect(result).rejects.toThrow();
    expect(recipeCalls).toEqual([]);
    expect(pantryCalls).toEqual([]);
  });

  test("returns an empty coverage card without inventing groceries for recipes without ingredient strings", async () => {
    const { pantryCalls, result } = invoke({ name: "Salt Water" }, { ingredients: [] });

    await expect(result).resolves.toMatchObject({
      ingredients: [],
      summary: "No saved ingredient strings to check.",
      coverage: { ingredientCount: 0, inPantryCount: 0, missingCount: 0 },
    });
    expect(pantryCalls).toEqual([{ householdId: "household-1" }]);
  });
});
