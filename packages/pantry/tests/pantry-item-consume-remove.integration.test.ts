import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createIsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import { createPantryContentsListAction } from "@repo/pantry/actions/pantry-contents-list";
import { createPantryItemConsumeAction } from "@repo/pantry/actions/pantry-item-consume";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";
import { createPantryItemRemoveAction } from "@repo/pantry/actions/pantry-item-remove";
import type { PantryContentsListResult } from "@repo/pantry/contracts/pantry-contents-list-result";
import type { PantryItemConsumeInput } from "@repo/pantry/contracts/pantry-item-consume-input";
import type { PantryItemCreateInput } from "@repo/pantry/contracts/pantry-item-create-input";
import type { PantryItemRemoveInput } from "@repo/pantry/contracts/pantry-item-remove-input";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import type { IsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";

type PantryActionName =
  | "pantry.contents.list"
  | "pantry.item.consume"
  | "pantry.item.create"
  | "pantry.item.remove";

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

const invokeWithAuth = async <Name extends PantryActionName, Input, Output>(
  name: Name,
  input: Input,
  auth: AuthContext,
  action: Parameters<typeof invokeAction<Name, Input, Output, unknown, never, false, never>>[0],
  idempotencyKey: string,
) => {
  const intent = createActionIntent({
    name,
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-item-consume-remove.integration.test.ts",
    idempotencyKey,
    correlationId: `corr-${idempotencyKey}`,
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
    clock: { now: () => new Date("2026-05-05T12:00:00.000Z") },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, { receivedAt: "2026-05-05T12:00:00.000Z" }),
    tracer,
  });

  return Effect.runPromise(provideActionContext(invokeAction(action, intent), context));
};

describe("pantry item consume/remove integration", () => {
  test("BDD: Given two households have the same pantry item, When one consumes it through real Postgres, Then only that household loses the item and replay is idempotent", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const householdA = await testDatabase.insertHousehold("Kitchen A");
    const householdB = await testDatabase.insertHousehold("Kitchen B");
    const createAction = createPantryItemCreateAction({
      connectionString: testDatabase.databaseUrl,
    });
    const consumeAction = createPantryItemConsumeAction({
      connectionString: testDatabase.databaseUrl,
    });
    const listAction = createPantryContentsListAction({
      connectionString: testDatabase.databaseUrl,
    });

    for (const [householdId, idempotencyKey] of [
      [householdA, "idem-create-a"],
      [householdB, "idem-create-b"],
    ] as const) {
      await invokeWithAuth(
        "pantry.item.create",
        { name: "Milk", confidence: 0.9, source: "manual" } satisfies PantryItemCreateInput,
        makeAuth(householdId),
        createAction,
        idempotencyKey,
      );
    }

    const firstConsume = await invokeWithAuth(
      "pantry.item.consume",
      { name: "milk", reason: "used", source: "cli" } satisfies PantryItemConsumeInput,
      makeAuth(householdA),
      consumeAction,
      "idem-consume-a",
    );
    const replayedConsume = await invokeWithAuth(
      "pantry.item.consume",
      { name: "milk", reason: "used", source: "cli" } satisfies PantryItemConsumeInput,
      makeAuth(householdA),
      consumeAction,
      "idem-consume-a",
    );
    const householdAList = (await invokeWithAuth(
      "pantry.contents.list",
      {},
      makeAuth(householdA),
      listAction,
      "idem-list-a",
    )) as PantryContentsListResult;
    const householdBList = (await invokeWithAuth(
      "pantry.contents.list",
      {},
      makeAuth(householdB),
      listAction,
      "idem-list-b",
    )) as PantryContentsListResult;

    expect(firstConsume).toMatchObject({ consumed: true });
    expect(replayedConsume).toMatchObject({
      consumed: true,
      provenance: { idempotency: { replayed: true } },
    });
    expect(householdAList.items.map((item) => item.name)).toEqual([]);
    expect(householdBList.items.map((item) => item.name)).toEqual(["Milk"]);
  });

  test("BDD: Given an active pantry item, When it is removed through real Postgres twice with the same key, Then removal is household-scoped and idempotent", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const householdA = await testDatabase.insertHousehold("Kitchen A");
    const householdB = await testDatabase.insertHousehold("Kitchen B");
    const createAction = createPantryItemCreateAction({
      connectionString: testDatabase.databaseUrl,
    });
    const removeAction = createPantryItemRemoveAction({
      connectionString: testDatabase.databaseUrl,
    });
    const listAction = createPantryContentsListAction({
      connectionString: testDatabase.databaseUrl,
    });

    for (const [householdId, idempotencyKey] of [
      [householdA, "idem-create-remove-a"],
      [householdB, "idem-create-remove-b"],
    ] as const) {
      await invokeWithAuth(
        "pantry.item.create",
        { name: "Eggs", confidence: 0.9, source: "manual" } satisfies PantryItemCreateInput,
        makeAuth(householdId),
        createAction,
        idempotencyKey,
      );
    }

    const firstRemove = await invokeWithAuth(
      "pantry.item.remove",
      { name: "eggs", source: "cli" } satisfies PantryItemRemoveInput,
      makeAuth(householdA),
      removeAction,
      "idem-remove-a",
    );
    const replayedRemove = await invokeWithAuth(
      "pantry.item.remove",
      { name: "eggs", source: "cli" } satisfies PantryItemRemoveInput,
      makeAuth(householdA),
      removeAction,
      "idem-remove-a",
    );
    const householdAList = (await invokeWithAuth(
      "pantry.contents.list",
      {},
      makeAuth(householdA),
      listAction,
      "idem-list-remove-a",
    )) as PantryContentsListResult;
    const householdBList = (await invokeWithAuth(
      "pantry.contents.list",
      {},
      makeAuth(householdB),
      listAction,
      "idem-list-remove-b",
    )) as PantryContentsListResult;

    expect(firstRemove).toMatchObject({ removed: true });
    expect(replayedRemove).toMatchObject({
      removed: true,
      provenance: { idempotency: { replayed: true } },
    });
    expect(householdAList.items.map((item) => item.name)).toEqual([]);
    expect(householdBList.items.map((item) => item.name)).toEqual(["Eggs"]);
  });
});
