import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookableRoute } from "@/routes/pantry-cookable-route";
import { createPantryCookableListAction } from "@repo/pantry/actions/pantry-cookable-list";
import type { PantryCookableListInput } from "@repo/pantry/contracts/pantry-cookable-list-input";
import type { PantryCookableListResult } from "@repo/pantry/contracts/pantry-cookable-list-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cookable",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cookable",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const headersWithout = (
  omitted: readonly (keyof typeof validHeaders)[],
): Record<string, string> => {
  const headers: Record<string, string> = { ...validHeaders };
  for (const name of omitted) {
    delete headers[name];
  }
  return headers;
};

const stubResult: PantryCookableListResult = {
  primary: [
    {
      id: "salmon",
      name: "Salmon",
      normalizedName: "salmon",
      quantityEstimate: "1 lb",
      category: "protein.seafood",
      estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
      freshnessStatus: "use_soon",
      effectiveConfidence: 0.9,
    },
  ],
  supporting: [
    {
      id: "rice",
      name: "Rice",
      normalizedName: "rice",
      quantityEstimate: "2 cups",
      category: "grain",
      estimatedExpirationAt: "2026-05-20T00:00:00.000Z",
      freshnessStatus: "fresh",
      effectiveConfidence: 0.9,
    },
  ],
  risky: [
    {
      id: "spinach",
      name: "Spinach",
      normalizedName: "spinach",
      quantityEstimate: null,
      category: "produce.leafy",
      estimatedExpirationAt: "2026-05-08T00:00:00.000Z",
      freshnessStatus: "fresh",
      effectiveConfidence: 0.4,
      reasons: ["low_confidence"],
    },
  ],
  summary: {
    primaryCount: 1,
    supportingCount: 1,
    riskyCount: 1,
    resultClass: "ok",
  },
  provenance: {
    actionName: "pantry.cookable.list",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cookable",
  },
};

describe("GET /pantry/cookable", () => {
  test("maps request context and query options through the runtime cookable action", async () => {
    const route = createPantryCookableRoute({
      action: defineAction({
        name: "pantry.cookable.list",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryCookableListInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: PantryCookableListInput;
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
    }).request("/pantry/cookable?limit=2&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cookable",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 2 },
    });
  });

  test("returns the stable cookable envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableRoute({
          action: defineAction({
            name: "pantry.cookable.list",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableListInput,
            output: {} as PantryCookableListResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid cookable query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableRoute({
          action: defineAction({
            name: "pantry.cookable.list",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableListInput,
            output: {} as PantryCookableListResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable?limit=0&includeRisky=maybe", {
      method: "GET",
      headers: validHeaders,
    });

    expect(invoked).toBe(false);
    expect(response.status).toBe(422);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      category: "input",
      code: "transport.query.invalid",
      status: 422,
    });
  });

  test("fails closed before persistence when household context is missing", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableRoute({
          action: createPantryCookableListAction({
            listContents: async () => {
              throw new Error("Expected request to fail before persistence.");
            },
          }),
        }),
      ],
    }).request("/pantry/cookable", {
      method: "GET",
      headers: headersWithout(["x-fond-household-id", "x-fond-household-role"]),
    });

    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      action: "pantry.cookable.list",
      category: "authorization",
      code: "auth.missing_household_context",
      correlationId: "corr-api-cookable",
      status: 403,
    });
  });
});
