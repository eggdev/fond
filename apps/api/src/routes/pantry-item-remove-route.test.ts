import { afterEach, describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryItemCreateRoute } from "@/routes/pantry-item-create-route";
import { createPantryItemRemoveRoute } from "@/routes/pantry-item-remove-route";
import { createIsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";
import { createPantryItemRemoveAction } from "@repo/pantry/actions/pantry-item-remove";
import type { PantryItemRemoveInput } from "@repo/pantry/contracts/pantry-item-remove-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validPantryRemoveHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-remove",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-idempotency-key": "idem-api-remove",
  "x-request-id": "request-api-remove",
  "x-received-at": "2026-05-06T12:00:00.000Z",
};

const validPantryRemoveBody = {
  name: "Milk",
  source: "cli",
};

const pantryRemoveHeadersWithout = (
  omitted: readonly (keyof typeof validPantryRemoveHeaders)[],
): Record<string, string> => {
  const headers: Record<string, string> = { ...validPantryRemoveHeaders };

  for (const name of omitted) {
    delete headers[name];
  }

  return headers;
};

const createProblemResponseApp = () =>
  createHonoApiApp({
    allowDevAuth: true,
    routes: [
      createPantryItemRemoveRoute({
        action: createPantryItemRemoveAction({
          removeItem: async () => {
            throw new Error("Expected request to fail before pantry item persistence.");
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

describe("POST /pantry/items/remove", () => {
  test("marks an item removed through the pantry action with dev actor and household headers", async () => {
    const response = await createHonoApiApp({
      allowDevAuth: true,
      routes: [
        createPantryItemRemoveRoute({
          action: createPantryItemRemoveAction({
            removeItem: async (input) => ({
              removed: true,
              item: {
                id: "item-api",
                householdId: input.householdId,
                name: "Whole Milk",
                normalizedName: input.normalizedName,
                category: null,
                quantityEstimate: null,
                confidence: 1,
                source: "manual",
                eventTime: new Date("2026-05-05T12:00:00.000Z"),
                insertedAt: new Date("2026-05-05T12:00:01.000Z"),
                correlationId: "corr-create",
                interactionId: null,
                estimatedExpirationAt: null,
                removedAt: input.eventTime,
                removedSource: input.source,
                removedCorrelationId: input.correlationId,
                removedInteractionId: input.interactionId ?? null,
              },
            }),
          }),
        }),
      ],
    }).request("/pantry/items/remove", {
      method: "POST",
      headers: validPantryRemoveHeaders,
      body: JSON.stringify({
        name: "  Whole   Milk  ",
        source: "cli",
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      removed: true,
      item: {
        id: "item-api",
        householdId: "hh-api",
        name: "Whole Milk",
        normalizedName: "whole milk",
        removedAt: expect.any(String),
      },
      provenance: {
        actionName: "pantry.item.remove",
        actorId: "user-api",
        householdId: "hh-api",
        correlationId: "corr-api-remove",
      },
    });
  });

  test("replays duplicate remove with the same scoped idempotency key without appending another event", async () => {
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
        createPantryItemRemoveRoute({
          action: createPantryItemRemoveAction({
            connectionString: apiIntegrationDatabase.databaseUrl,
          }),
        }),
      ],
    });
    const baseHeaders = {
      "content-type": "application/json",
      "x-fond-household-id": householdId,
      "x-fond-household-role": "owner",
      "x-fond-user-id": "user-idempotency-remove",
      "x-received-at": "2026-05-06T12:00:00.000Z",
      "x-request-id": "request-idempotency-remove",
    };

    const create = await app.request("/pantry/items", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-replay-create",
        "x-idempotency-key": "idem-remove-replay-create",
      },
      body: JSON.stringify({ name: "Milk", confidence: 1, source: "manual" }),
    });
    const first = await app.request("/pantry/items/remove", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-replay-first",
        "x-idempotency-key": "idem-remove-replay",
      },
      body: JSON.stringify({ name: "Milk", source: "cli" }),
    });
    const second = await app.request("/pantry/items/remove", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-replay-second",
        "x-idempotency-key": "idem-remove-replay",
      },
      body: JSON.stringify({ name: "Milk", source: "cli" }),
    });

    expect(create.status).toBe(201);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const firstBody = (await first.json()) as {
      readonly item: { readonly id: string; readonly removedAt: string };
    };
    const secondBody = (await second.json()) as {
      readonly item: { readonly id: string; readonly removedAt: string };
      readonly provenance: { readonly idempotency: { readonly replayed: boolean } };
    };
    expect(secondBody.item.id).toBe(firstBody.item.id);
    expect(secondBody.item.removedAt).toBe(firstBody.item.removedAt);
    expect(secondBody.provenance.idempotency.replayed).toBe(true);
    expect(await apiIntegrationDatabase.countPantryItemsForHousehold(householdId)).toBe(1);
    expect(await apiIntegrationDatabase.countPantryItemEventsForHousehold(householdId)).toBe(2);
  });

  test("returns an idempotency conflict when the same remove key has a different payload", async () => {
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
        createPantryItemRemoveRoute({
          action: createPantryItemRemoveAction({
            connectionString: apiIntegrationDatabase.databaseUrl,
          }),
        }),
      ],
    });
    const baseHeaders = {
      "content-type": "application/json",
      "x-fond-household-id": householdId,
      "x-fond-household-role": "owner",
      "x-fond-user-id": "user-idempotency-remove",
      "x-received-at": "2026-05-06T12:00:00.000Z",
      "x-request-id": "request-idempotency-remove-conflict",
    };

    await app.request("/pantry/items", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-conflict-create-milk",
        "x-idempotency-key": "idem-remove-conflict-create-milk",
      },
      body: JSON.stringify({ name: "Milk", confidence: 1, source: "manual" }),
    });
    await app.request("/pantry/items", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-conflict-create-oats",
        "x-idempotency-key": "idem-remove-conflict-create-oats",
      },
      body: JSON.stringify({ name: "Oats", confidence: 1, source: "manual" }),
    });
    const first = await app.request("/pantry/items/remove", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-conflict-first",
        "x-idempotency-key": "idem-remove-conflict",
      },
      body: JSON.stringify({ name: "Milk", source: "cli" }),
    });
    const second = await app.request("/pantry/items/remove", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-remove-conflict-second",
        "x-idempotency-key": "idem-remove-conflict",
      },
      body: JSON.stringify({ name: "Oats", source: "cli" }),
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({
      code: "idempotency.fingerprint_mismatch",
      status: 409,
    });
    expect(await apiIntegrationDatabase.countPantryItemEventsForHousehold(householdId)).toBe(3);
  });

  test("maps request body and auth context through the runtime action", async () => {
    const route = createPantryItemRemoveRoute({
      action: defineAction({
        name: "pantry.item.remove",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryItemRemoveInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly idempotencyKey: string;
          readonly input: PantryItemRemoveInput;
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
    }).request("/pantry/items/remove", {
      method: "POST",
      headers: validPantryRemoveHeaders,
      body: JSON.stringify(validPantryRemoveBody),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-remove",
      householdId: "hh-api",
      idempotencyKey: "idem-api-remove",
      input: validPantryRemoveBody,
    });
  });

  test("returns a problem response when dev actor headers are missing", async () => {
    const response = await createProblemResponseApp().request("/pantry/items/remove", {
      method: "POST",
      headers: pantryRemoveHeadersWithout(["x-fond-user-id"]),
      body: JSON.stringify(validPantryRemoveBody),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      action: "pantry.item.remove",
      category: "auth",
      code: "auth.unauthenticated",
    });
  });

  test("returns a problem response when household headers are missing", async () => {
    const response = await createProblemResponseApp().request("/pantry/items/remove", {
      method: "POST",
      headers: pantryRemoveHeadersWithout(["x-fond-household-id", "x-fond-household-role"]),
      body: JSON.stringify(validPantryRemoveBody),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      action: "pantry.item.remove",
      category: "authorization",
      code: "auth.missing_household_context",
    });
  });
});
