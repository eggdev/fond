import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingStatusExplanationRoute } from "@/routes/pantry-cooking-status-explanation-route";
import type { PantryCookingStatusExplanationResult } from "@repo/pantry/contracts/pantry-cooking-status-explanation-result";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-status-explain",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-status-explain",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingStatusExplanationResult = {
  statusClass: "ready_with_inspection",
  inspectionClass: "inspection_recommended",
  readinessClass: "ready_to_cook",
  handoffResultClass: "ready",
  safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
  inspectionPreview: ["Spinach"],
  nextReadOnlyCommands: ["fond pantry cookable ready inspect", "fond pantry cookable handoff"],
  whyLines: [
    "Safe handoff exists: Salmon + Rice.",
    "Inspection recommended before using: Spinach.",
    "Next read-only detail: fond pantry cookable ready inspect.",
    "No recipe generated.",
  ],
  decisionFactors: [
    "safe_handoff_available",
    "inspection_recommended",
    "recipe_generation_deferred",
  ],
  summary:
    "Ready with inspection because Salmon with Rice is safe, but Spinach needs pantry inspection first. No recipe generated.",
  statusRoute: "/pantry/cookable/status",
  sourceActionName: "pantry.cooking.status",
  provenance: {
    actionName: "pantry.cooking.status.explain",
    sourceActionName: "pantry.cooking.status",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-status-explain",
  },
};

describe("GET /pantry/cookable/status/explain", () => {
  test("maps request context and query options through the runtime status explanation action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingStatusExplanationRoute({
          action: defineAction({
            name: "pantry.cooking.status.explain",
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
    }).request("/pantry/cookable/status/explain?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-status-explain",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free status explanation envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingStatusExplanationRoute({
          action: defineAction({
            name: "pantry.cooking.status.explain",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingStatusExplanationResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/status/explain", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid explanation query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingStatusExplanationRoute({
          action: defineAction({
            name: "pantry.cooking.status.explain",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingStatusExplanationResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/status/explain?limit=0&includeRisky=maybe", {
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
