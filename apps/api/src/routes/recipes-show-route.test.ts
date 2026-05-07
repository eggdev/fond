import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createRecipesShowRoute, recipesShowRoute } from "@/routes/recipes-show-route";
import type { RecipesShowInput } from "@repo/recipes/contracts/recipes-show-input";
import type { RecipesShowResult } from "@repo/recipes/contracts/recipes-show-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "x-correlation-id": "corr-api-recipes-show",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-recipes-show",
  "x-received-at": "2026-05-07T12:00:00.000Z",
};

const stubResult: RecipesShowResult = {
  recipe: {
    id: "recipe-1",
    householdId: "hh-api",
    name: "Soy-Garlic Salmon Bowl",
    description: "Simple weeknight bowl for salmon, rice, and vegetables.",
    ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
    steps: ["Season salmon.", "Cook salmon and serve over rice."],
    source: "cli",
    createdAt: "2026-05-07T12:00:00.000Z",
    updatedAt: "2026-05-07T12:30:00.000Z",
  },
  provenance: { actionName: "recipes.show", actorId: "user-api", householdId: "hh-api" },
};

describe("GET /recipes/show", () => {
  test("route is registered at GET /recipes/show", () => {
    expect(recipesShowRoute.method).toBe("GET");
    expect(recipesShowRoute.path).toBe("/recipes/show");
  });

  test("maps request auth context and required name through the runtime show action", async () => {
    const route = createRecipesShowRoute({
      action: defineAction({
        name: "recipes.show",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as RecipesShowInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: RecipesShowInput;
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
    }).request("/recipes/show?name=Soy-Garlic%20Salmon%20Bowl", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-recipes-show",
      householdId: "hh-api",
      input: { name: "Soy-Garlic Salmon Bowl" },
    });
  });

  test("returns the stable recipe detail envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createRecipesShowRoute({
          action: defineAction({
            name: "recipes.show",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesShowInput,
            output: {} as RecipesShowResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/recipes/show?name=Soy-Garlic%20Salmon%20Bowl", {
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
        createRecipesShowRoute({
          action: defineAction({
            name: "recipes.show",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as RecipesShowInput,
            output: {} as RecipesShowResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    });

    for (const path of [
      "/recipes/show",
      "/recipes/show?name=",
      "/recipes/show?name=one&name=two",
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
