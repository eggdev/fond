import { afterEach, describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createPantryItemConsumeRoute } from "@/routes/pantry-item-consume-route";
import { createPantryItemCreateRoute } from "@/routes/pantry-item-create-route";
import { createIsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import { createPantryItemConsumeAction } from "@repo/pantry/actions/pantry-item-consume";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";
import type { PantryItemConsumeInput } from "@repo/pantry/contracts/pantry-item-consume-input";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

const validHeaders = {
  "content-type": "application/json",
  "x-correlation-id": "corr-api-consume",
  "x-fond-household-id": "hh-api",
  "x-fond-household-role": "owner",
  "x-fond-user-id": "user-api",
  "x-idempotency-key": "idem-api-consume",
  "x-request-id": "request-api-consume",
  "x-received-at": "2026-05-06T12:00:00.000Z",
};

let apiIntegrationDatabase:
  | Awaited<ReturnType<typeof createIsolatedMigratedTestDatabase>>
  | undefined;

afterEach(async () => {
  await apiIntegrationDatabase?.close();
  apiIntegrationDatabase = undefined;
});

describe("POST /pantry/items/consume", () => {
  test("returns an idempotency conflict when the same consume key has a different payload", async () => {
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
        createPantryItemConsumeRoute({
          action: createPantryItemConsumeAction({
            connectionString: apiIntegrationDatabase.databaseUrl,
          }),
        }),
      ],
    });
    const baseHeaders = {
      "content-type": "application/json",
      "x-fond-household-id": householdId,
      "x-fond-household-role": "owner",
      "x-fond-user-id": "user-idempotency-consume",
      "x-received-at": "2026-05-06T12:00:00.000Z",
      "x-request-id": "request-idempotency-consume-conflict",
    };

    const create = await app.request("/pantry/items", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-consume-conflict-create-yogurt",
        "x-idempotency-key": "idem-consume-conflict-create-yogurt",
      },
      body: JSON.stringify({ name: "Yogurt", confidence: 1, source: "manual" }),
    });
    const first = await app.request("/pantry/items/consume", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-consume-conflict-first",
        "x-idempotency-key": "idem-consume-conflict",
      },
      body: JSON.stringify({
        name: "Yogurt",
        reason: "used",
        source: "cli",
        eventTime: "2026-05-06T12:00:00.000Z",
      }),
    });
    const second = await app.request("/pantry/items/consume", {
      method: "POST",
      headers: {
        ...baseHeaders,
        "x-correlation-id": "corr-consume-conflict-second",
        "x-idempotency-key": "idem-consume-conflict",
      },
      body: JSON.stringify({
        name: "Yogurt",
        reason: "discarded",
        source: "cli",
        eventTime: "2026-05-06T12:00:00.000Z",
      }),
    });

    expect(create.status).toBe(201);
    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({
      code: "idempotency.fingerprint_mismatch",
      status: 409,
    });
    expect(await apiIntegrationDatabase.countPantryItemEventsForHousehold(householdId)).toBe(2);
  });

  test("maps used/discarded request body and auth context through pantry.item.consume", async () => {
    const route = createPantryItemConsumeRoute({
      action: defineAction({
        name: "pantry.item.consume",
        kind: "atomic",
        visibility: "public",
        transactional: false,
        capabilities: [] as const,
        input: {} as PantryItemConsumeInput,
        output: {} as {
          readonly actorId: string;
          readonly correlationId: string | undefined;
          readonly householdId: string | undefined;
          readonly idempotencyKey: string;
          readonly input: PantryItemConsumeInput;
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

    const response = await createHonoApiApp({ allowDevAuth: true, routes: [route] }).request(
      "/pantry/items/consume",
      {
        method: "POST",
        headers: validHeaders,
        body: JSON.stringify({
          name: "Chicken thighs",
          reason: "used",
          source: "cli",
          eventTime: "2026-05-06T12:00:00.000Z",
          interactionId: "interaction-use",
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      actorId: "user-api",
      correlationId: "corr-api-consume",
      householdId: "hh-api",
      idempotencyKey: "idem-api-consume",
      input: {
        name: "Chicken thighs",
        reason: "used",
        source: "cli",
        eventTime: "2026-05-06T12:00:00.000Z",
        interactionId: "interaction-use",
      },
    });
  });
});
