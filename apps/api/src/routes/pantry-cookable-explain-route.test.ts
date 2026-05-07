import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookableExplainRoute } from "@/routes/pantry-cookable-explain-route";
import { createPantryCookableExplainAction } from "@repo/pantry/actions/pantry-cookable-explain";
import type { PantryCookableExplainInput } from "@repo/pantry/contracts/pantry-cookable-explain-input";
import type { PantryCookableExplainResult } from "@repo/pantry/contracts/pantry-cookable-explain-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cookable-explain",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cookable-explain",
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

const stubResult: PantryCookableExplainResult = {
  item: {
    id: "salmon",
    name: "Salmon",
    normalizedName: "salmon",
    quantityEstimate: "1 lb",
    category: "protein.seafood",
    estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
    freshnessStatus: "use_soon",
    effectiveConfidence: 0.92,
  },
  matchedCount: 1,
  reasons: [],
  resultClass: "safe_primary",
  explanation: "Salmon is cook-first because it is use-soon.",
  provenance: {
    actionName: "pantry.cookable.explain",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cookable-explain",
  },
};

describe("GET /pantry/cookable/explain", () => {
  test("maps name query and request context through the runtime explain action", async () => {
    const route = createPantryCookableExplainRoute({
      action: defineAction({
        name: "pantry.cookable.explain",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryCookableExplainInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: PantryCookableExplainInput;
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
    }).request("/pantry/cookable/explain?name=salmon", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cookable-explain",
      householdId: "hh-api",
      input: { name: "salmon" },
    });
  });

  test("returns the stable cookable explanation envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableExplainRoute({
          action: defineAction({
            name: "pantry.cookable.explain",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableExplainInput,
            output: {} as PantryCookableExplainResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/explain?name=salmon", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects missing name before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableExplainRoute({
          action: defineAction({
            name: "pantry.cookable.explain",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableExplainInput,
            output: {} as PantryCookableExplainResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/explain", {
      method: "GET",
      headers: validHeaders,
    });

    expect(invoked).toBe(false);
    expect(response.status).toBe(422);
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
        createPantryCookableExplainRoute({
          action: createPantryCookableExplainAction({
            listContents: async () => {
              throw new Error("Expected request to fail before persistence.");
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/explain?name=salmon", {
      method: "GET",
      headers: headersWithout(["x-fond-household-id", "x-fond-household-role"]),
    });

    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      action: "pantry.cookable.explain",
      category: "authorization",
      code: "auth.missing_household_context",
      correlationId: "corr-api-cookable-explain",
      status: 403,
    });
  });
});
