import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createIsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";

import type { IsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import type { PantryItemCreateInput } from "@repo/pantry/contracts/pantry-item-create-input";

let testDatabase: IsolatedMigratedTestDatabase | undefined;

beforeEach(async () => {
  testDatabase = await createIsolatedMigratedTestDatabase();
});

afterEach(async () => {
  const database = testDatabase;
  testDatabase = undefined;
  await database?.close();
});

const makeAuth = (householdId: string, role: string): AuthContext => ({
  authenticated: true,
  claims: {},
  household: { householdId, role },
  session: { id: "session-1", issuedAt: "2026-05-05T12:00:00.000Z" },
  subject: { id: "user-1", kind: "user" },
});

const invokeCreate = async (
  input: PantryItemCreateInput,
  auth: AuthContext,
  idempotencyKey = "idem-create",
) => {
  if (!testDatabase) {
    throw new Error("Test database was not initialized.");
  }

  const action = createPantryItemCreateAction({
    connectionString: testDatabase.databaseUrl,
  });
  const intent = createActionIntent({
    name: "pantry.item.create",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-item-create.integration.test.ts",
    idempotencyKey,
    correlationId: "corr-create",
    requestedAt: "2026-05-05T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor: {
      id: "user-1",
      kind: "user",
      subject: { id: "user-1", kind: "user" },
    },
    auth,
    clock: {
      now: () => new Date("2026-05-05T12:00:00.000Z"),
    },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, {
      receivedAt: "2026-05-05T12:00:00.000Z",
    }),
    tracer,
  });

  return Effect.runPromise(provideActionContext(invokeAction(action, intent), context));
};

describe("pantry.item.create", () => {
  test("creates pantry state and provenance for a household member", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const householdId = await testDatabase.insertHousehold("Kitchen");

    const result = await invokeCreate(
      {
        name: "  Whole   Milk  ",
        category: "dairy",
        quantityEstimate: "1 carton",
        confidence: 0.82,
        source: "manual",
        eventTime: "2026-05-05T12:30:00.000Z",
        interactionId: "interaction-1",
      },
      makeAuth(householdId, "member"),
    );

    expect(result).toMatchObject({
      item: {
        householdId,
        name: "Whole Milk",
        normalizedName: "whole milk",
        category: "dairy",
        quantityEstimate: "1 carton",
        confidence: 0.82,
        source: "manual",
        eventTime: "2026-05-05T12:30:00.000Z",
        correlationId: "corr-create",
        interactionId: "interaction-1",
      },
      provenance: {
        actionName: "pantry.item.create",
        actorId: "user-1",
        householdId,
        correlationId: "corr-create",
        idempotency: {
          key: "idem-create",
          replayed: false,
          persistence: "runtime-local",
          scope: {
            actionName: "pantry.item.create",
            actorId: "user-1",
            householdId,
          },
        },
      },
    });
    expect(result.item.id).toBeString();
    expect(result.item.insertedAt).toEqual(expect.any(String));
  });
});
