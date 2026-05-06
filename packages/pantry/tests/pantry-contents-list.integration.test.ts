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
import { createPantryContentsListAction } from "@repo/pantry/actions/pantry-contents-list";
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

const makeAuth = (householdId: string, role = "member"): AuthContext => ({
  authenticated: true,
  claims: {},
  household: { householdId, role },
  session: { id: "session-1", issuedAt: "2026-05-05T12:00:00.000Z" },
  subject: { id: "user-1", kind: "user" },
});

const invokeWithAuth = async <
  Name extends "pantry.item.create" | "pantry.contents.list",
  Input,
  Output,
>(
  name: Name,
  input: Input,
  auth: AuthContext,
  action: Parameters<typeof invokeAction<Name, Input, Output, unknown, never, false, never>>[0],
) => {
  const intent = createActionIntent({
    name,
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-contents-list.integration.test.ts",
    idempotencyKey: `idem-${name}`,
    correlationId: `corr-${name}`,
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

describe("pantry.contents.list integration", () => {
  test("lists the current household through the real create/list persistence path", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const householdA = await testDatabase.insertHousehold("Kitchen A");
    const householdB = await testDatabase.insertHousehold("Kitchen B");
    const createAction = createPantryItemCreateAction({
      connectionString: testDatabase.databaseUrl,
    });
    const listAction = createPantryContentsListAction({
      connectionString: testDatabase.databaseUrl,
    });

    await invokeWithAuth(
      "pantry.item.create",
      {
        name: "Milk",
        confidence: 0.9,
        source: "manual",
        eventTime: "2026-05-04T12:00:00.000Z",
      } satisfies PantryItemCreateInput,
      makeAuth(householdA),
      createAction,
    );
    await invokeWithAuth(
      "pantry.item.create",
      {
        name: "Other milk",
        confidence: 0.9,
        source: "manual",
        eventTime: "2026-05-04T12:00:00.000Z",
      } satisfies PantryItemCreateInput,
      makeAuth(householdB),
      createAction,
    );

    const result = await invokeWithAuth(
      "pantry.contents.list",
      {},
      makeAuth(householdA),
      listAction,
    );

    expect(result.items.map((item) => item.name)).toEqual(["Milk"]);
    expect(result.items.every((item) => item.householdId === householdA)).toBe(true);
    expect(result.summary).toMatchObject({
      itemCount: 1,
      resultClass: "ok",
    });
  });
});
