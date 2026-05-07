import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createRecipesListRoute, recipesListRoute } from "@/routes/recipes-list-route";
import type { RecipesListInput } from "@repo/recipes/contracts/recipes-list-input";
import type { RecipesListResult } from "@repo/recipes/contracts/recipes-list-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "x-correlation-id": "corr-api-recipes-list",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-recipes-list",
  "x-received-at": "2026-05-07T12:00:00.000Z",
};

const stubResult: RecipesListResult = {
  recipes: [
    {
      id: "recipe-1",
      householdId: "hh-api",
      name: "Soy-Garlic Salmon Bowl",
      description: "Simple weeknight bowl",
      ingredientCount: 3,
      stepCount: 2,
      source: "cli",
      createdAt: "2026-05-07T12:00:00.000Z",
    },
  ],
  provenance: { actionName: "recipes.list", actorId: "user-api", householdId: "hh-api" },
};

describe("GET /recipes", () => {
  test("route is registered at GET /recipes", () => {
    expect(recipesListRoute.method).toBe("GET");
    expect(recipesListRoute.path).toBe("/recipes");
  });

  test("maps request auth context and optional limit through the runtime list action", async () => {
    const route = createRecipesListRoute({
      action: defineAction({
        name: "recipes.list",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as RecipesListInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: RecipesListInput;
        },
        handler: (input) =>
          Effect.gen(function* () {
            const context = yield* getActionContext();
            return {
              actorId: context.actor.id,
              correlationId: context.request.correlationId,
              householdId: context.auth.household?.householdId,
              input,
            };
          }),
      }),
    });

    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [route],
    }).request("/recipes?limit=5", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-recipes-list",
      householdId: "hh-api",
      input: { limit: 5 },
    });
  });

  test("returns the stable recipes list envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createRecipesListRoute({
          action: defineAction({
            name: "recipes.list",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesListInput,
            output: {} as RecipesListResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/recipes", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid limit before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createRecipesListRoute({
          action: defineAction({
            name: "recipes.list",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesListInput,
            output: {} as RecipesListResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/recipes?limit=0", { method: "GET", headers: validHeaders });

    expect(invoked).toBe(false);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      category: "input",
      code: "transport.query.invalid",
      status: 422,
    });
  });
});
