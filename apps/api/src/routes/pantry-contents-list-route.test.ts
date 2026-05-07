import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryContentsListRoute } from "@/routes/pantry-contents-list-route";
import { createPantryContentsListAction } from "@repo/pantry/actions/pantry-contents-list";
import type { PantryContentsListInput } from "@repo/pantry/contracts/pantry-contents-list-input";
import type { PantryContentsListResult } from "@repo/pantry/contracts/pantry-contents-list-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validPantryListHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-list",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-idempotency-key": "idem-api-list",
  "x-request-id": "request-api-list",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const pantryListHeadersWithout = (
  omitted: readonly (keyof typeof validPantryListHeaders)[],
): Record<string, string> => {
  const headers: Record<string, string> = { ...validPantryListHeaders };

  for (const name of omitted) {
    delete headers[name];
  }

  return headers;
};

const stubResult: PantryContentsListResult = {
  items: [
    {
      id: "item-spinach",
      householdId: "hh-api",
      name: "Spinach",
      normalizedName: "spinach",
      category: "produce.leafy",
      quantityEstimate: "1 bag",
      confidence: 1,
      source: "cli",
      eventTime: "2026-05-01T00:00:00.000Z",
      insertedAt: "2026-05-01T00:00:01.000Z",
      estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
      correlationId: "corr-create",
      interactionId: null,
      signals: {
        effectiveConfidence: 1,
        freshnessStatus: "use_soon",
        lowConfidence: false,
        stale: false,
      },
    },
  ],
  summary: {
    itemCount: 1,
    lowConfidenceCount: 0,
    staleCount: 0,
    freshness: {
      expiredCount: 0,
      unknownCount: 0,
      useSoonCount: 1,
    },
    resultClass: "attention_needed",
  },
  provenance: {
    actionName: "pantry.contents.list",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-list",
  },
};

describe("GET /pantry/contents", () => {
  test("maps request context through the runtime list action", async () => {
    const route = createPantryContentsListRoute({
      action: defineAction({
        name: "pantry.contents.list",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryContentsListInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: PantryContentsListInput;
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
    }).request("/pantry/contents", {
      method: "GET",
      headers: validPantryListHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-list",
      householdId: "hh-api",
      input: {},
    });
  });

  test("returns the stable list envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryContentsListRoute({
          action: defineAction({
            name: "pantry.contents.list",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryContentsListInput,
            output: {} as PantryContentsListResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/contents", {
      method: "GET",
      headers: validPantryListHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("maps query filters to the runtime list action", async () => {
    const route = createPantryContentsListRoute({
      action: defineAction({
        name: "pantry.contents.list",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryContentsListInput,
        output: {} as { readonly input: PantryContentsListInput },
        handler: (input) => Effect.succeed({ input }),
      }),
    });

    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [route],
    }).request("/pantry/contents?attention=use_soon&category=produce.leafy&query=spin", {
      method: "GET",
      headers: validPantryListHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      input: {
        attention: "use_soon",
        category: "produce.leafy",
        query: "spin",
      },
    });
  });

  test("rejects invalid attention filters before invoking the action", async () => {
    let invoked = false;
    const route = createPantryContentsListRoute({
      action: defineAction({
        name: "pantry.contents.list",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryContentsListInput,
        output: {} as PantryContentsListResult,
        handler: () => {
          invoked = true;
          return Effect.succeed(stubResult);
        },
      }),
    });

    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [route],
    }).request("/pantry/contents?attention=banana", {
      method: "GET",
      headers: validPantryListHeaders,
    });

    expect(invoked).toBe(false);
    expect(response.status).toBe(422);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      category: "input",
      code: "transport.query.invalid",
      status: 422,
      type: "urn:fond:problem:transport.query.invalid",
    });
  });

  test("returns a problem response when household headers are missing", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryContentsListRoute({
          action: createPantryContentsListAction({
            listContents: async () => {
              throw new Error("Expected request to fail before pantry contents persistence.");
            },
          }),
        }),
      ],
    }).request("/pantry/contents", {
      method: "GET",
      headers: pantryListHeadersWithout(["x-fond-household-id", "x-fond-household-role"]),
    });

    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      action: "pantry.contents.list",
      category: "authorization",
      code: "auth.missing_household_context",
      correlationId: "corr-api-list",
      status: 403,
      type: "urn:fond:problem:auth.missing_household_context",
    });
  });
});
