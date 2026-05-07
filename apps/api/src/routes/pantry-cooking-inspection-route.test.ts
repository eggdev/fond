import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingInspectionRoute } from "@/routes/pantry-cooking-inspection-route";
import type { PantryCookingInspectionResult } from "@repo/pantry/contracts/pantry-cooking-inspection-result";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-inspection",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-inspection",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingInspectionResult = {
  inspectionClass: "inspection_recommended",
  readinessClass: "ready_to_cook",
  handoffResultClass: "ready",
  safeCount: 2,
  checkFirstCount: 1,
  safeHandoff: { anchorName: "Salmon", companionNames: ["Rice"] },
  inspectionItems: [
    {
      name: "Spinach",
      position: 1,
      instruction: "Inspect pantry evidence before cooking with this item.",
    },
  ],
  checklist: ["1. Spinach — inspect pantry evidence before cooking with this item"],
  summary:
    "Inspect 1 pantry item before cooking: Spinach. Safe handoff still available: Salmon with Rice. No recipe generated.",
  readinessRoute: "/pantry/cookable/readiness",
  detailRoute: "/pantry/cookable/handoff",
  sourceActionName: "pantry.cooking.readiness",
  provenance: {
    actionName: "pantry.cooking.inspection",
    sourceActionName: "pantry.cooking.readiness",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-inspection",
  },
};

describe("GET /pantry/cookable/readiness/inspection", () => {
  test("maps request context and query options through the runtime cooking inspection action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingInspectionRoute({
          action: defineAction({
            name: "pantry.cooking.inspection",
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
    }).request("/pantry/cookable/readiness/inspection?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-inspection",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free cooking inspection envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingInspectionRoute({
          action: defineAction({
            name: "pantry.cooking.inspection",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingInspectionResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/readiness/inspection", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid inspection query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingInspectionRoute({
          action: defineAction({
            name: "pantry.cooking.inspection",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingInspectionResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/readiness/inspection?limit=0&includeRisky=maybe", {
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
