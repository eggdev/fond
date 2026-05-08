import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import { createRecipesListAction } from "@repo/recipes/actions/recipes-list";
import type { RecipesListInput } from "@repo/recipes/contracts/recipes-list-input";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";

const recipeRow = (overrides: {
  readonly id: string;
  readonly householdId?: string;
  readonly name: string;
  readonly createdAt: string;
  readonly ingredients?: readonly string[];
  readonly steps?: readonly string[];
}) => ({
  id: overrides.id,
  householdId: overrides.householdId ?? "household-1",
  createdByUserId: "user-1",
  createdByActorId: "user-1",
  name: overrides.name,
  normalizedName: overrides.name.toLowerCase().replace(/ /g, "-"),
  description: null,
  ingredients: overrides.ingredients ?? [],
  steps: overrides.steps ?? [],
  source: "cli",
  createdAt: new Date(overrides.createdAt),
  updatedAt: new Date(overrides.createdAt),
});

const rows = [
  recipeRow({
    id: "newer",
    name: "Soy-Garlic Salmon Bowl",
    createdAt: "2026-05-07T12:00:00.000Z",
    ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
    steps: ["Season salmon.", "Serve over rice."],
  }),
  recipeRow({
    id: "older",
    name: "Miso Soup",
    createdAt: "2026-05-06T12:00:00.000Z",
    ingredients: ["miso"],
    steps: ["Simmer."],
  }),
];

const invoke = (input: RecipesListInput, options: { readonly authenticated?: boolean } = {}) => {
  const calls: string[] = [];
  const action = createRecipesListAction({
    store: {
      listRecipesForHousehold: async (householdId) => {
        calls.push(householdId);
        return rows;
      },
    },
  });
  const intent = createActionIntent({
    name: action.name,
    input,
    mode: "invoke",
    surface: "cli",
    source: "test",
    idempotencyKey: "recipes-list-test",
    correlationId: "corr",
    requestedAt: "2026-05-07T12:00:00.000Z",
  });
  const authenticated = options.authenticated ?? true;
  const context = createActionContext({
    actor: authenticated ? { id: "user-1", kind: "user" } : { id: "anonymous", kind: "anonymous" },
    auth: authenticated
      ? {
          authenticated: true,
          claims: {},
          provider: "test",
          household: { householdId: "household-1", role: "owner" },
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

describe("recipes.list", () => {
  test("fails closed before persistence without household auth", async () => {
    const { calls, result } = invoke({}, { authenticated: false });

    await expect(result).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  test("lists selected household recipes newest first with compact counts and provenance", async () => {
    const { calls, result } = invoke({});

    await expect(result).resolves.toEqual({
      recipes: [
        {
          id: "newer",
          householdId: "household-1",
          name: "Soy-Garlic Salmon Bowl",
          description: null,
          ingredientCount: 3,
          stepCount: 2,
          source: "cli",
          createdAt: "2026-05-07T12:00:00.000Z",
        },
        {
          id: "older",
          householdId: "household-1",
          name: "Miso Soup",
          description: null,
          ingredientCount: 1,
          stepCount: 1,
          source: "cli",
          createdAt: "2026-05-06T12:00:00.000Z",
        },
      ],
      provenance: { actionName: "recipes.list", actorId: "user-1", householdId: "household-1" },
    });
    expect(calls).toEqual(["household-1"]);
  });

  test("defaults to ten recipes, accepts a max of fifty, and rejects invalid limits before persistence", async () => {
    await expect(invoke({ limit: 1 }).result).resolves.toMatchObject({
      recipes: [{ id: "newer" }],
    });
    await expect(invoke({ limit: 50 }).result).resolves.toMatchObject({
      recipes: [{ id: "newer" }, { id: "older" }],
    });

    const zero = invoke({ limit: 0 });
    await expect(zero.result).rejects.toThrow();
    expect(zero.calls).toEqual([]);

    const tooLarge = invoke({ limit: 51 });
    await expect(tooLarge.result).rejects.toThrow();
    expect(tooLarge.calls).toEqual([]);
  });
});
