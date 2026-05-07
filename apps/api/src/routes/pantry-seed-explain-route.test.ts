import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantrySeedExplainRoute } from "@/routes/pantry-seed-explain-route";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantrySeedExplainResult } from "@repo/pantry/contracts/pantry-seed-explain-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-seed-explain",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-seed-explain",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantrySeedExplainResult = {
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
  anchorReason: {
    itemId: "salmon",
    item: {
      id: "salmon",
      name: "Salmon",
      normalizedName: "salmon",
      quantityEstimate: "1 lb",
      category: "protein.seafood",
      estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
      freshnessStatus: "use_soon",
      effectiveConfidence: 0.9,
    },
    reasons: ["use_soon"],
    explanation: "Salmon is the anchor because it is safe and use-soon.",
  },
  companionReasons: [],
  excludedReasons: [],
  selectionRules: ["use-soon safe items before fresh support"],
  explanation: "Seed rationale: Salmon is the anchor because it is safe and use-soon.",
  provenance: {
    actionName: "pantry.seed.explain",
    seedActionName: "pantry.cookable.seed",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-seed-explain",
  },
};

describe("GET /pantry/cookable/seed/explain", () => {
  test("maps request context and query options through the runtime seed explanation action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantrySeedExplainRoute({
          action: defineAction({
            name: "pantry.seed.explain",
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
        }),
      ],
    }).request("/pantry/cookable/seed/explain?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-seed-explain",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable pantry seed explanation envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantrySeedExplainRoute({
          action: defineAction({
            name: "pantry.seed.explain",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantrySeedExplainResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/seed/explain", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });
});
