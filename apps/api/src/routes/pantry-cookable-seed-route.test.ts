import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookableSeedRoute } from "@/routes/pantry-cookable-seed-route";
import { createPantryCookableSeedAction } from "@repo/pantry/actions/pantry-cookable-seed";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookableSeedResult } from "@repo/pantry/contracts/pantry-cookable-seed-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cookable-seed",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cookable-seed",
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

const stubResult: PantryCookableSeedResult = {
  resultClass: "ready",
  anchor: {
    id: "salmon",
    name: "Salmon",
    normalizedName: "salmon",
    quantityEstimate: "1 lb",
    category: "protein.seafood",
    estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
    freshnessStatus: "use_soon",
    effectiveConfidence: 0.9,
  },
  companions: [],
  checkFirst: [],
  seed: "Start from Salmon as the pantry seed.",
  provenance: {
    actionName: "pantry.cookable.seed",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cookable-seed",
  },
};

describe("GET /pantry/cookable/seed", () => {
  test("maps request context and query options through the runtime seed action", async () => {
    const route = createPantryCookableSeedRoute({
      action: defineAction({
        name: "pantry.cookable.seed",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryCookableSeedInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly input: PantryCookableSeedInput;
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
    }).request("/pantry/cookable/seed?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cookable-seed",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable pantry seed envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableSeedRoute({
          action: defineAction({
            name: "pantry.cookable.seed",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookableSeedResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/seed", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid seed query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookableSeedRoute({
          action: defineAction({
            name: "pantry.cookable.seed",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookableSeedResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/seed?limit=0&includeRisky=maybe", {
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
        createPantryCookableSeedRoute({
          action: createPantryCookableSeedAction({
            listContents: async () => {
              throw new Error("Expected request to fail before persistence.");
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/seed", {
      method: "GET",
      headers: headersWithout(["x-fond-household-id", "x-fond-household-role"]),
    });

    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      action: "pantry.cookable.seed",
      category: "authorization",
      code: "auth.missing_household_context",
      correlationId: "corr-api-cookable-seed",
      status: 403,
    });
  });
});
