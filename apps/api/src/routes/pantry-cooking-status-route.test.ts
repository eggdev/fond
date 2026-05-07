import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingStatusRoute } from "@/routes/pantry-cooking-status-route";
import type { PantryCookingStatusResult } from "@repo/pantry/contracts/pantry-cooking-status-result";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-status",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-status",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingStatusResult = {
  statusClass: "ready_with_inspection",
  inspectionClass: "inspection_recommended",
  readinessClass: "ready_to_cook",
  handoffResultClass: "ready",
  safeCount: 2,
  inspectionCount: 1,
  safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
  inspectionPreview: ["Spinach"],
  statusLines: [
    "Status: ready with inspection",
    "Safe handoff: Salmon + Rice",
    "Inspect first: Spinach",
    "Next read-only detail: fond pantry cookable ready inspect",
    "No recipe generated.",
  ],
  nextReadOnlyRoutes: ["/pantry/cookable/readiness/inspection", "/pantry/cookable/handoff"],
  nextReadOnlyCommands: ["fond pantry cookable ready inspect", "fond pantry cookable handoff"],
  summary:
    "Ready with inspection: Salmon with Rice is available, but inspect Spinach first. No recipe generated.",
  sourceActionName: "pantry.cooking.inspection",
  provenance: {
    actionName: "pantry.cooking.status",
    sourceActionName: "pantry.cooking.inspection",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-status",
  },
};

describe("GET /pantry/cookable/status", () => {
  test("maps request context and query options through the runtime cooking status action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingStatusRoute({
          action: defineAction({
            name: "pantry.cooking.status",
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
    }).request("/pantry/cookable/status?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-status",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free cooking status envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingStatusRoute({
          action: defineAction({
            name: "pantry.cooking.status",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingStatusResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/status", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid status query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingStatusRoute({
          action: defineAction({
            name: "pantry.cooking.status",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingStatusResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/status?limit=0&includeRisky=maybe", {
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
