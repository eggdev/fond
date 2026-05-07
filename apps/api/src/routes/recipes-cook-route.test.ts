import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createRecipesCookRoute, recipesCookRoute } from "@/routes/recipes-cook-route";
import type { RecipesCookInput } from "@repo/recipes/contracts/recipes-cook-input";
import type { RecipesCookResult } from "@repo/recipes/contracts/recipes-cook-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "x-correlation-id": "corr-api-recipes-cook",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-recipes-cook",
  "x-received-at": "2026-05-07T12:00:00.000Z",
};

const stubResult: RecipesCookResult = {
  recipe: {
    id: "recipe-1",
    householdId: "hh-api",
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
  provenance: { actionName: "recipes.cook", actorId: "user-api", householdId: "hh-api" },
};

describe("GET /recipes/cook", () => {
  test("route is registered at GET /recipes/cook", () => {
    expect(recipesCookRoute.method).toBe("GET");
    expect(recipesCookRoute.path).toBe("/recipes/cook");
  });

  test("maps request auth context and required name through the runtime cook action", async () => {
    const route = createRecipesCookRoute({
      action: defineAction({
        name: "recipes.cook",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as RecipesCookInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: RecipesCookInput;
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
    }).request("/recipes/cook?name=Soy-Garlic%20Salmon%20Bowl", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-recipes-cook",
      householdId: "hh-api",
      input: { name: "Soy-Garlic Salmon Bowl" },
    });
  });

  test("returns the stable cook-card envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createRecipesCookRoute({
          action: defineAction({
            name: "recipes.cook",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesCookInput,
            output: {} as RecipesCookResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/recipes/cook?name=Soy-Garlic%20Salmon%20Bowl", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects missing blank or duplicate name before invoking the action", async () => {
    let invoked = false;
    const app = createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createRecipesCookRoute({
          action: defineAction({
            name: "recipes.cook",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesCookInput,
            output: {} as RecipesCookResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    });

    for (const path of [
      "/recipes/cook",
      "/recipes/cook?name=",
      "/recipes/cook?name=one&name=two",
    ]) {
      const response = await app.request(path, { method: "GET", headers: validHeaders });
      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({
        category: "input",
        code: "transport.query.invalid",
        status: 422,
      });
    }
    expect(invoked).toBe(false);
  });
});
