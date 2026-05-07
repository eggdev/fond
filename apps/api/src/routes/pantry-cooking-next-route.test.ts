import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingNextRoute } from "@/routes/pantry-cooking-next-route";
import type { PantryCookingNextResult } from "@repo/pantry/contracts/pantry-cooking-next-result";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-next",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-next",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingNextResult = {
  statusClass: "ready_with_inspection",
  inspectionClass: "inspection_recommended",
  readinessClass: "ready_to_cook",
  safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
  inspectionPreview: ["Spinach"],
  availableReadOnlyCommands: [
    "fond pantry cookable ready inspect --limit 3 --include-risky",
    "fond pantry cookable handoff --limit 3 --include-risky",
  ],
  nextStepClass: "inspect_first",
  nextCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
  nextRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
  whyNext: [
    "Status is ready with inspection, so inspect check-first pantry items before opening the handoff.",
    "No recipe generated; no pantry mutation queued.",
  ],
  deferredBecause: [
    "recipe_generation_deferred",
    "grocery_generation_deferred",
    "pantry_mutation_deferred",
    "cooking_session_deferred",
  ],
  sourceActionName: "pantry.cooking.status.explain",
  statusRoute: "/pantry/cookable/status",
  explanationRoute: "/pantry/cookable/status/explain",
  provenance: {
    actionName: "pantry.cooking.next",
    sourceActionName: "pantry.cooking.status.explain",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-next",
  },
};

describe("GET /pantry/cookable/status/next", () => {
  test("maps request context and query options through the runtime next action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingNextRoute({
          action: defineAction({
            name: "pantry.cooking.next",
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
    }).request("/pantry/cookable/status/next?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-next",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free next-step envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingNextRoute({
          action: defineAction({
            name: "pantry.cooking.next",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingNextResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/status/next", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid next query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingNextRoute({
          action: defineAction({
            name: "pantry.cooking.next",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingNextResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/status/next?limit=0&includeRisky=maybe", {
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
