import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createRecipesCheckRoute, recipesCheckRoute } from "@/routes/recipes-check-route";
import type { RecipesCheckInput } from "@repo/recipes/contracts/recipes-check-input";
import type { RecipesCheckResult } from "@repo/recipes/contracts/recipes-check-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "x-correlation-id": "corr-api-recipes-check",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-recipes-check",
  "x-received-at": "2026-05-07T12:00:00.000Z",
};

const stubResult: RecipesCheckResult = {
  recipe: {
    id: "recipe-1",
    householdId: "hh-api",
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
    { position: 2, text: "soy sauce", status: "missing" },
  ],
  summary: "1 in pantry, 1 missing",
  coverage: { ingredientCount: 2, inPantryCount: 1, missingCount: 1 },
  deferredBecause: [
    "No grocery list generation happened in this slice.",
    "No shopping suggestion happened in this slice.",
    "No pantry decrement or use happened in this slice.",
    "No fuzzy ingredient parsing or matching happened in this slice.",
    "No recipe generation happened in this slice.",
    "No timers or cooking-session tracking happened in this slice.",
  ],
  provenance: { actionName: "recipes.check", actorId: "user-api", householdId: "hh-api" },
};

describe("GET /recipes/check", () => {
  test("route is registered at GET /recipes/check", () => {
    expect(recipesCheckRoute.method).toBe("GET");
    expect(recipesCheckRoute.path).toBe("/recipes/check");
  });

  test("maps request auth context and required name through the runtime check action", async () => {
    const route = createRecipesCheckRoute({
      action: defineAction({
        name: "recipes.check",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as RecipesCheckInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: RecipesCheckInput;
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
    }).request("/recipes/check?name=Soy-Garlic%20Salmon%20Bowl", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-recipes-check",
      householdId: "hh-api",
      input: { name: "Soy-Garlic Salmon Bowl" },
    });
  });

  test("returns the stable recipe pantry-check envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createRecipesCheckRoute({
          action: defineAction({
            name: "recipes.check",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesCheckInput,
            output: {} as RecipesCheckResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/recipes/check?name=Soy-Garlic%20Salmon%20Bowl", {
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
        createRecipesCheckRoute({
          action: defineAction({
            name: "recipes.check",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesCheckInput,
            output: {} as RecipesCheckResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    });

    for (const path of [
      "/recipes/check",
      "/recipes/check?name=",
      "/recipes/check?name=one&name=two",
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
