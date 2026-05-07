import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingEntryRoute } from "@/routes/pantry-cooking-entry-route";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingEntryResult } from "@repo/pantry/contracts/pantry-cooking-entry-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-entry",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-entry",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingEntryResult = {
  entryState: "inspect_first",
  headline: "Pantry entry: inspect pantry items before cooking decisions.",
  primaryCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
  primaryRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
  guideCommand: "fond pantry cookable status guide --limit 3 --include-risky",
  guideRoute: "/pantry/cookable/status/guide",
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
  entryLines: [
    "Pantry entry: inspect pantry items before cooking decisions.",
    "Safe handoff: Salmon + Rice",
    "Inspect first: Spinach",
    "Primary read-only command: fond pantry cookable ready inspect --limit 3 --include-risky",
    "Guide: fond pantry cookable status guide --limit 3 --include-risky",
    "No recipe generated; no groceries suggested; no pantry mutation queued.",
  ],
  deferredBecause: [
    "recipe_generation_deferred",
    "grocery_generation_deferred",
    "pantry_mutation_deferred",
    "cooking_session_deferred",
    "guide_only_deferred",
    "entry_only_deferred",
  ],
  sourceActionName: "pantry.cooking.guide",
  provenance: {
    actionName: "pantry.cooking.entry",
    sourceActionName: "pantry.cooking.guide",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-entry",
  },
};

describe("GET /pantry/cookable/status/entry", () => {
  test("maps request context and query options through the runtime entry action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingEntryRoute({
          action: defineAction({
            name: "pantry.cooking.entry",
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
    }).request("/pantry/cookable/status/entry?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-entry",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free entry envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingEntryRoute({
          action: defineAction({
            name: "pantry.cooking.entry",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingEntryResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/status/entry", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid entry query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingEntryRoute({
          action: defineAction({
            name: "pantry.cooking.entry",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingEntryResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/status/entry?limit=0&includeRisky=maybe", {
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
