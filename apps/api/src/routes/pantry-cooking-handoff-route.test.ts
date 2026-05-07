import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingHandoffRoute } from "@/routes/pantry-cooking-handoff-route";
import type { PantryCookingHandoffResult } from "@repo/pantry/contracts/pantry-cooking-handoff-result";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-handoff",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-handoff",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const candidate = (id: string, name: string, quantityEstimate: string) => ({
  id,
  name,
  normalizedName: name.toLowerCase(),
  quantityEstimate,
  category: "test",
  estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
  freshnessStatus: "use_soon" as const,
  effectiveConfidence: 0.9,
});

const stubResult: PantryCookingHandoffResult = {
  resultClass: "ready",
  seed: {
    anchor: candidate("salmon", "Salmon", "1 lb"),
    companions: [candidate("rice", "Rice", "2 cups")],
    checkFirst: [],
  },
  rationale: {
    anchorReason: {
      itemId: "salmon",
      item: candidate("salmon", "Salmon", "1 lb"),
      reasons: ["use_soon"],
      explanation: "Salmon is the anchor because it is safe and use-soon.",
    },
    companionReasons: [],
    excludedReasons: [],
    selectionRules: [
      "limit applies to anchor plus companions only; excluded warnings remain separate",
    ],
    explanation: "Seed rationale: Salmon is the anchor because it is safe and use-soon.",
  },
  safeToUse: [candidate("salmon", "Salmon", "1 lb"), candidate("rice", "Rice", "2 cups")],
  checkFirst: [],
  handoff: "Cooking handoff: Start from Salmon; safe companions: Rice. No recipe generated.",
  packet: {
    anchorName: "Salmon",
    companionNames: ["Rice"],
    avoidNames: [],
    reasonSummary: "Salmon is safe and use-soon.",
    sourceActionName: "pantry.seed.explain",
    noRecipeGenerated: true,
  },
  provenance: {
    actionName: "pantry.cooking.handoff",
    sourceActionName: "pantry.seed.explain",
    seedActionName: "pantry.cookable.seed",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-handoff",
  },
};

describe("GET /pantry/cookable/handoff", () => {
  test("maps request context and query options through the runtime cooking handoff action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingHandoffRoute({
          action: defineAction({
            name: "pantry.cooking.handoff",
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
    }).request("/pantry/cookable/handoff?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-handoff",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free cooking handoff envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingHandoffRoute({
          action: defineAction({
            name: "pantry.cooking.handoff",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingHandoffResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/handoff", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid handoff query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingHandoffRoute({
          action: defineAction({
            name: "pantry.cooking.handoff",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingHandoffResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/handoff?limit=0&includeRisky=maybe", {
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
});
