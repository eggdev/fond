import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryCookingReadinessRoute } from "@/routes/pantry-cooking-readiness-route";
import type { PantryCookingReadinessResult } from "@repo/pantry/contracts/pantry-cooking-readiness-result";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-cooking-readiness",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-request-id": "request-api-cooking-readiness",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const stubResult: PantryCookingReadinessResult = {
  readinessClass: "ready_to_cook",
  handoffResultClass: "ready",
  safeCount: 2,
  checkFirstCount: 1,
  anchorName: "Salmon",
  companionNames: ["Rice"],
  checkFirstNames: ["Spinach"],
  summary: "Ready: Salmon with Rice; check first: Spinach. No recipe generated.",
  detailRoute: "/pantry/cookable/handoff",
  sourceActionName: "pantry.cooking.handoff",
  provenance: {
    actionName: "pantry.cooking.readiness",
    sourceActionName: "pantry.cooking.handoff",
    actorId: "user-api",
    householdId: "hh-api",
    correlationId: "corr-api-cooking-readiness",
  },
};

describe("GET /pantry/cookable/readiness", () => {
  test("maps request context and query options through the runtime cooking readiness action", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingReadinessRoute({
          action: defineAction({
            name: "pantry.cooking.readiness",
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
    }).request("/pantry/cookable/readiness?limit=3&includeRisky=true", {
      method: "GET",
      headers: validHeaders,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-cooking-readiness",
      householdId: "hh-api",
      input: { includeRisky: true, limit: 3 },
    });
  });

  test("returns the stable recipe-free cooking readiness envelope", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingReadinessRoute({
          action: defineAction({
            name: "pantry.cooking.readiness",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingReadinessResult,
            handler: () => Effect.succeed(stubResult),
          }),
        }),
      ],
    }).request("/pantry/cookable/readiness", { method: "GET", headers: validHeaders });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(stubResult);
  });

  test("rejects invalid readiness query before invoking the action", async () => {
    let invoked = false;
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryCookingReadinessRoute({
          action: defineAction({
            name: "pantry.cooking.readiness",
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [] as const,
            input: {} as PantryCookableSeedInput,
            output: {} as PantryCookingReadinessResult,
            handler: () => {
              invoked = true;
              return Effect.succeed(stubResult);
            },
          }),
        }),
      ],
    }).request("/pantry/cookable/readiness?limit=0&includeRisky=maybe", {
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
