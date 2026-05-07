import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingGuideRoute } from "@/routes/pantry-cooking-guide-route";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingGuideResult } from "@repo/pantry/contracts/pantry-cooking-guide-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-guide",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-guide",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingGuideResult = {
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
  guideLines: [
    "Pantry cooking status: ready_with_inspection",
    "Safe handoff: Salmon + Rice",
    "Inspect first: Spinach",
    "Next read-only step: fond pantry cookable ready inspect --limit 3 --include-risky",
    "Available read-only details: fond pantry cookable ready inspect --limit 3 --include-risky; fond pantry cookable handoff --limit 3 --include-risky",
    "No recipe generated; no groceries suggested; no pantry mutation queued.",
  ],
  guideSections: [
    { id: "status", title: "Status", lines: ["Pantry cooking status: ready_with_inspection"] },
    { id: "safe_handoff", title: "Safe handoff", lines: ["Safe handoff: Salmon + Rice"] },
    { id: "inspection", title: "Inspection", lines: ["Inspect first: Spinach"] },
    {
      id: "next_step",
      title: "Next step",
      lines: ["Next read-only step: fond pantry cookable ready inspect --limit 3 --include-risky"],
    },
    {
      id: "available_read_only_details",
      title: "Available read-only details",
      lines: [
        "Available read-only details: fond pantry cookable ready inspect --limit 3 --include-risky; fond pantry cookable handoff --limit 3 --include-risky",
      ],
    },
    {
      id: "deferrals",
      title: "Deferrals",
      lines: ["No recipe generated; no groceries suggested; no pantry mutation queued."],
    },
  ],
  deferredBecause: [
    "recipe_generation_deferred",
    "grocery_generation_deferred",
    "pantry_mutation_deferred",
    "cooking_session_deferred",
    "guide_only_deferred",
  ],
  sourceActionName: "pantry.cooking.next",
  nextRouteSource: "/pantry/cookable/status/next",
  statusRoute: "/pantry/cookable/status",
  explanationRoute: "/pantry/cookable/status/explain",
  provenance: {
    actionName: "pantry.cooking.guide",
    sourceActionName: "pantry.cooking.next",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-guide",
  },
};

describe("GET /pantry/cookable/status/guide", () => {
  test("maps request context and query options through the runtime guide action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingGuideRoute({
          action: defineAction({
            name: "pantry.cooking.guide",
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
    }).request("/pantry/cookable/status/guide?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-guide",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free guide envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingGuideRoute({
          action: defineAction({
            name: "pantry.cooking.guide",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingGuideResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/status/guide", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid guide query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingGuideRoute({
          action: defineAction({
            name: "pantry.cooking.guide",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingGuideResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/status/guide?limit=0&includeRisky=maybe", {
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
