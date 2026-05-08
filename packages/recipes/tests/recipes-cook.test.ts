import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import { createRecipesCookAction } from "@repo/recipes/actions/recipes-cook";
import type { RecipesCookInput } from "@repo/recipes/contracts/recipes-cook-input";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";

const recipeRow = (overrides: { readonly householdId?: string; readonly name?: string } = {}) => ({
  id: "recipe-1",
  householdId: overrides.householdId ?? "household-1",
  createdByUserId: "user-1",
  createdByActorId: "user-1",
  name: overrides.name ?? "Soy-Garlic Salmon Bowl",
  normalizedName: "soy-garlic salmon bowl",
  description: "Simple weeknight bowl for salmon, rice, and vegetables.",
  ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
  steps: ["Season salmon.", "Cook salmon and serve over rice."],
  source: "cli",
  createdAt: new Date("2026-05-07T12:00:00.000Z"),
  updatedAt: new Date("2026-05-07T12:30:00.000Z"),
});

const invoke = (
  input: RecipesCookInput,
  options: {
    readonly authenticated?: boolean;
    readonly household?: boolean;
    readonly found?: boolean;
  } = {},
) => {
  const calls: { householdId: string; name: string }[] = [];
  const action = createRecipesCookAction({
    store: {
      findRecipeForHouseholdByName: async (householdId, name) => {
        calls.push({ householdId, name });
        return options.found === false ? null : recipeRow();
      },
    },
  });
  const intent = createActionIntent({
    name: action.name,
    input,
    mode: "invoke",
    surface: "cli",
    source: "test",
    idempotencyKey: "recipes-cook-test",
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
    calls,
    result: Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
  };
};

describe("recipes.cook", () => {
  test("fails closed before persistence without authenticated household context", async () => {
    const anonymous = invoke({ name: "Soy-Garlic Salmon Bowl" }, { authenticated: false });
    await expect(anonymous.result).rejects.toThrow();
    expect(anonymous.calls).toEqual([]);

    const noHousehold = invoke({ name: "Soy-Garlic Salmon Bowl" }, { household: false });
    await expect(noHousehold.result).rejects.toThrow();
    expect(noHousehold.calls).toEqual([]);
  });

  test("builds a cook card from a selected-household exact-name recipe", async () => {
    const { calls, result } = invoke({ name: "  Soy-Garlic   Salmon Bowl  " });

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
      prepChecklist: [
        { position: 1, text: "salmon fillet" },
        { position: 2, text: "cooked rice" },
        { position: 3, text: "soy sauce" },
      ],
      cookSteps: [
        { position: 1, text: "Season salmon." },
        { position: 2, text: "Cook salmon and serve over rice." },
      ],
      summary: "3 prep items, 2 cooking steps",
      deferredBecause: [
        "No pantry matching happened in this slice.",
        "No grocery list generation happened in this slice.",
        "No timers or cooking-session tracking happened in this slice.",
        "No recipe generation happened in this slice.",
      ],
      provenance: { actionName: "recipes.cook", actorId: "user-1", householdId: "household-1" },
    });
    expect(calls).toEqual([{ householdId: "household-1", name: "Soy-Garlic Salmon Bowl" }]);
  });

  test("returns a typed not-found problem for a missing exact household recipe", async () => {
    const { calls, result } = invoke({ name: "Salmon" }, { found: false });

    await expect(result).rejects.toThrow();
    expect(calls).toEqual([{ householdId: "household-1", name: "Salmon" }]);
  });

  test("rejects blank names before persistence", async () => {
    const { calls, result } = invoke({ name: "   " });

    await expect(result).rejects.toThrow();
    expect(calls).toEqual([]);
  });
});
