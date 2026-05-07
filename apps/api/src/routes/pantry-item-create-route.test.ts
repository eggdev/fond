import { afterEach, describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryItemCreateRoute } from "@/routes/pantry-item-create-route";
import { createIsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";

import type { PantryItemCreateInput } from "@repo/pantry/contracts/pantry-item-create-input";

const validPantryCreateHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-problem",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-idempotency-key": "idem-api-problem",
  "x-request-id": "request-api-problem",
  "x-received-at": "2026-05-05T12:00:00.000Z",
};

const validPantryCreateBody = {
  name: "Milk",
  confidence: 1,
  source: "manual",
};

const pantryCreateHeadersWithout = (
  omitted: readonly (keyof typeof validPantryCreateHeaders)[],
): Record<string, string> => {
  const headers: Record<string, string> = { ...validPantryCreateHeaders };

  for (const name of omitted) {
    delete headers[name];
  }

  return headers;
};

const createProblemResponseApp = () =>
  createHonoApiApp({
    allowDevAuth: true,
    routes: [
      createPantryItemCreateRoute({
        action: createPantryItemCreateAction({
          store: {
            createIdempotent: async () => {
              throw new Error("Expected request to fail before pantry item persistence.");
            },
          },
        }),
      }),
    ],
  });

let apiIntegrationDatabase:
  | Awaited<ReturnType<typeof createIsolatedMigratedTestDatabase>>
  | undefined;

afterEach(async () => {
  await apiIntegrationDatabase?.close();
  apiIntegrationDatabase = undefined;
});

describe("POST /pantry/items", () => {
  test("creates through the pantry action with dev actor and household headers", async () => {
    const route = createPantryItemCreateRoute({
      action: createPantryItemCreateAction({
        store: {
          createIdempotent: async (input) => ({
            row: {
              id: "item-api",
              householdId: input.householdId,
              name: input.name,
              normalizedName: input.normalizedName,
              category: input.category ?? null,
              quantityEstimate: input.quantityEstimate ?? null,
              confidence: input.confidence,
              source: input.source,
              eventTime: input.eventTime,
              insertedAt: new Date("2026-05-05T12:00:01.000Z"),
              correlationId: input.correlationId,
              interactionId: input.interactionId ?? null,
              estimatedExpirationAt: input.estimatedExpirationAt ?? null,
              removedAt: null,
              removedSource: null,
              removedCorrelationId: null,
              removedInteractionId: null,
            },
            replayed: false,
          }),
        },
      }),
    });

    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [route],
    }).request("/pantry/items", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-correlation-id": "corr-api-real-action",
        "x-fond-household-id": "hh-api",
        "x-fond-household-role": "owner",
        "x-fond-user-id": "user-api",
        "x-idempotency-key": "idem-api-real-action",
        "x-request-id": "request-api-real-action",
        "x-received-at": "2026-05-05T12:00:00.000Z",
      },
      body: JSON.stringify({
        name: "  Whole   Milk  ",
        confidence: 0.9,
        source: "manual",
      }),
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      item: {
        id: "item-api",
        householdId: "hh-api",
        name: "Whole Milk",
        normalizedName: "whole milk",
      },
      provenance: {
        actorId: "user-api",
        householdId: "hh-api",
        idempotency: {
          key: "idem-api-real-action",
          persistence: "runtime-local",
          scope: {
            actionName: "pantry.item.create",
            actorId: "user-api",
            householdId: "hh-api",
          },
        },
      },
    });
  });

  test("replays the same scoped idempotency key without creating duplicate pantry rows", async () => {
    apiIntegrationDatabase = await createIsolatedMigratedTestDatabase();
    const householdId = await apiIntegrationDatabase.insertHousehold("Idempotent Kitchen");
    const app = createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryItemCreateRoute({
          action: createPantryItemCreateAction({
            connectionString: apiIntegrationDatabase.databaseUrl,
          }),
        }),
      ],
    });
    const headers = {
      "content-type": "application/json",
      "x-correlation-id": "corr-idempotency-create",
      "x-fond-household-id": householdId,
      "x-fond-household-role": "owner",
      "x-fond-user-id": "user-idempotency",
      "x-idempotency-key": "idem-pantry-create-replay",
      "x-request-id": "request-idempotency-create",
      "x-received-at": "2026-05-05T12:00:00.000Z",
    };
    const body = JSON.stringify({
      name: "Black beans",
      confidence: 1,
      source: "manual",
    });

    const first = await app.request("/pantry/items", { method: "POST", headers, body });
    const second = await app.request("/pantry/items", { method: "POST", headers, body });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const firstBody = (await first.json()) as {
      readonly item: { readonly id: string };
    };
    const secondBody = (await second.json()) as {
      readonly item: { readonly id: string };
      readonly provenance: { readonly idempotency: { readonly replayed: boolean } };
    };
    expect(secondBody.item.id).toBe(firstBody.item.id);
    expect(secondBody.provenance.idempotency.replayed).toBe(true);

    expect(await apiIntegrationDatabase.countPantryItemsForHousehold(householdId)).toBe(1);
    expect(await apiIntegrationDatabase.countPantryItemEventsForHousehold(householdId)).toBe(1);
  });

  test("returns an idempotency conflict when the same key has a different payload", async () => {
    apiIntegrationDatabase = await createIsolatedMigratedTestDatabase();
    const householdId = await apiIntegrationDatabase.insertHousehold("Idempotent Kitchen");
    const app = createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryItemCreateRoute({
          action: createPantryItemCreateAction({
            connectionString: apiIntegrationDatabase.databaseUrl,
          }),
        }),
      ],
    });
    const headers = {
      "content-type": "application/json",
      "x-correlation-id": "corr-idempotency-conflict",
      "x-fond-household-id": householdId,
      "x-fond-household-role": "owner",
      "x-fond-user-id": "user-idempotency",
      "x-idempotency-key": "idem-pantry-create-conflict",
      "x-request-id": "request-idempotency-conflict",
      "x-received-at": "2026-05-05T12:00:00.000Z",
    };

    const first = await app.request("/pantry/items", {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Rice", confidence: 1, source: "manual" }),
    });
    const second = await app.request("/pantry/items", {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Oats", confidence: 1, source: "manual" }),
    });

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({
      code: "idempotency.fingerprint_mismatch",
      status: 409,
    });
  });

  test("maps request body and auth context through the runtime action", async () => {
    const route = createPantryItemCreateRoute({
      action: defineAction({
        name: "pantry.item.create",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryItemCreateInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly idempotencyKey: string;
          readonly input: PantryItemCreateInput;
        },
        handler: (input) =>
          Effect.gen(function* () {
            const context = yield* getActionContext();

            return {
              actorId: context.actor.id,
              correlationId: context.request.correlationId,
              householdId: context.auth.household?.householdId,
              idempotencyKey: context.idempotency.key,
              input,
            };
          }),
      }),
    });
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [route],
      resolveAuth: {
        resolve: () =>
          Effect.succeed({
            actor: {
              id: "user-1",
              kind: "user" as const,
              subject: { id: "user-1", kind: "user" as const },
            },
            auth: {
              authenticated: true,
              claims: {},
              household: { householdId: "hh-1", role: "member" },
              subject: { id: "user-1", kind: "user" as const },
            },
          }),
      },
    }).request("/pantry/items", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-correlation-id": "corr-api",
        "x-idempotency-key": "idem-api",
        "x-request-id": "request-api",
        "x-received-at": "2026-05-05T12:00:00.000Z",
      },
      body: JSON.stringify({
        name: "Milk",
        category: "produce.leafy",
        quantityEstimate: "1 carton",
        confidence: 0.9,
        source: "manual",
        eventTime: "2026-05-01T00:00:00.000Z",
      }),
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      actorId: "user-1",
      correlationId: "corr-api",
      householdId: "hh-1",
      idempotencyKey: "idem-api",
      input: {
        name: "Milk",
        category: "produce.leafy",
        quantityEstimate: "1 carton",
        confidence: 0.9,
        source: "manual",
        eventTime: "2026-05-01T00:00:00.000Z",
      },
    });
  });

  test("returns a problem response when dev actor headers are missing", async () => {
    const response = await createProblemResponseApp().request("/pantry/items", {
      method: "POST",
      headers: pantryCreateHeadersWithout(["x-fond-user-id"]),
      body: JSON.stringify(validPantryCreateBody),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      type: "urn:fond:problem:auth.unauthenticated",
      title: "Authentication required.",
      status: 401,
      action: "pantry.item.create",
      category: "auth",
      code: "auth.unauthenticated",
      correlationId: "corr-api-problem",
      requestId: "request-api-problem",
      retryable: false,
    });
  });

  test("returns a problem response when household headers are missing", async () => {
    const response = await createProblemResponseApp().request("/pantry/items", {
      method: "POST",
      headers: pantryCreateHeadersWithout(["x-fond-household-id", "x-fond-household-role"]),
      body: JSON.stringify(validPantryCreateBody),
    });

    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      type: "urn:fond:problem:auth.missing_household_context",
      title: "Household context required.",
      status: 403,
      action: "pantry.item.create",
      category: "authorization",
      code: "auth.missing_household_context",
      correlationId: "corr-api-problem",
      requestId: "request-api-problem",
      retryable: false,
    });
  });

  test("returns an action problem response when the body payload fails pantry validation", async () => {
    const response = await createProblemResponseApp().request("/pantry/items", {
      method: "POST",
      headers: validPantryCreateHeaders,
      body: JSON.stringify({
        name: "Milk",
        confidence: 1.1,
        source: " ",
      }),
    });

    expect(response.status).toBe(422);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      type: "urn:fond:problem:pantry.item_create.invalid_input",
      title: "Invalid pantry item create input.",
      status: 422,
      action: "pantry.item.create",
      category: "input",
      code: "pantry.item_create.invalid_input",
      correlationId: "corr-api-problem",
      requestId: "request-api-problem",
      retryable: false,
      issues: [
        {
          code: "blank",
          path: ["source"],
          source: "body",
        },
        {
          code: "out_of_range",
          path: ["confidence"],
          source: "body",
        },
      ],
    });
  });
});
