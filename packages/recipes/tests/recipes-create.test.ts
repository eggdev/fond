import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createRecipesCreateAction } from "@repo/recipes/actions/recipes-create";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";

const invoke = (authenticated: boolean, persisted: string[] = []) => {
  const action = createRecipesCreateAction({
    store: {
      createRecipe: async (input) => {
        persisted.push(input.name);
        return {
          id: "recipe-1",
          householdId: input.householdId,
          createdByUserId: input.createdByUserId ?? null,
          createdByActorId: input.actorId,
          name: input.name,
          normalizedName: "soy-garlic-salmon-bowl",
          description: input.description ?? null,
          ingredients: input.ingredients,
          steps: input.steps,
          source: "cli",
          createdAt: new Date("2026-05-07T00:00:00.000Z"),
          updatedAt: new Date("2026-05-07T00:00:00.000Z"),
          replayed: false,
        };
      },
    },
  });
  const input = {
    name: "Soy-Garlic Salmon Bowl",
    description: "Simple weeknight bowl",
    ingredients: ["salmon fillet"],
    steps: ["Cook salmon."],
  };
  const intent = createActionIntent({
    name: action.name,
    input,
    mode: "invoke",
    surface: "cli",
    source: "test",
    idempotencyKey: "recipe-test",
    correlationId: "corr",
    requestedAt: new Date().toISOString(),
  });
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
    clock: { now: () => new Date("2026-05-07T00:00:00.000Z") },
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
  return Effect.runPromise(provideActionContext(invokeAction(action, intent), context));
};

describe("recipes.create", () => {
  test("fails closed before persistence without household auth", async () => {
    const persisted: string[] = [];
    await expect(invoke(false, persisted)).rejects.toThrow();
    expect(persisted).toEqual([]);
  });
  test("creates a household scoped recipe from ordered ingredient and step strings", async () => {
    await expect(invoke(true)).resolves.toMatchObject({
      recipe: { name: "Soy-Garlic Salmon Bowl", ingredientCount: 1, stepCount: 1 },
    });
  });
});
