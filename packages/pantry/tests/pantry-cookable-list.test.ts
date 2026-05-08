import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createPantryCookableListAction } from "@repo/pantry/actions/pantry-cookable-list";
import type { PantryCookableListInput } from "@repo/pantry/contracts/pantry-cookable-list-input";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

const authenticatedAuth = (overrides: Partial<AuthContext> = {}): AuthContext => ({
  authenticated: true,
  claims: {},
  household: {
    householdId: "hh-1",
    role: "member",
  },
  subject: {
    id: "user-1",
    kind: "user",
  },
  ...overrides,
});

const userActor: Actor = {
  id: "user-1",
  kind: "user",
  subject: { id: "user-1", kind: "user" },
};

const pantryRow = (overrides: Partial<PantryItemPersistenceRow>): PantryItemPersistenceRow => ({
  id: "item-1",
  householdId: "hh-1",
  name: "Milk",
  normalizedName: "milk",
  category: "dairy",
  quantityEstimate: "1 carton",
  confidence: 0.9,
  source: "manual",
  eventTime: new Date("2026-05-05T12:00:00.000Z"),
  insertedAt: new Date("2026-05-05T12:00:01.000Z"),
  correlationId: "corr-create",
  interactionId: null,
  estimatedExpirationAt: null,
  removedAt: null,
  removedSource: null,
  removedCorrelationId: null,
  removedInteractionId: null,
  ...overrides,
});

const createInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableListInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookableListAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const intent = createActionIntent({
    name: "pantry.cookable.list",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cookable-list.test.ts",
    correlationId: "corr-cookable",
    idempotencyKey: "idem-cookable",
    requestedAt: "2026-05-05T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { entries, logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor,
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

  return {
    entries,
    listedHouseholds,
    run: () => Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
    runExit: () =>
      Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context)),
  };
};

describe("pantry.cookable.list", () => {
  test("prioritizes use-soon primary ingredients and separates risky check-first items", async () => {
    const invocation = createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "rice",
        name: "Rice",
        normalizedName: "rice",
        category: "grain",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        category: "protein.seafood",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
      pantryRow({
        id: "milk",
        name: "Milk",
        normalizedName: "milk",
        estimatedExpirationAt: new Date("2026-05-04T00:00:00.000Z"),
      }),
      pantryRow({
        id: "spinach",
        name: "Spinach",
        normalizedName: "spinach",
        confidence: 0.4,
        estimatedExpirationAt: new Date("2026-05-08T00:00:00.000Z"),
      }),
      pantryRow({
        id: "removed",
        name: "Removed salmon",
        normalizedName: "removed salmon",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
        removedAt: new Date("2026-05-05T11:00:00.000Z"),
      }),
    ]);

    const result = await invocation.run();

    expect(invocation.listedHouseholds).toEqual(["hh-1"]);
    expect(result.primary.map((item) => item.id)).toEqual(["salmon"]);
    expect(result.supporting.map((item) => item.id)).toEqual(["rice"]);
    expect(result.risky.map((item) => [item.id, item.reasons])).toEqual([
      ["milk", ["expired"]],
      ["spinach", ["low_confidence"]],
    ]);
    expect(result.summary.resultClass).toBe("ok");
    expect(result.provenance).toEqual({
      actionName: "pantry.cookable.list",
      actorId: "user-1",
      householdId: "hh-1",
      correlationId: "corr-cookable",
    });
  });

  test("returns no safe candidates while explaining risky exclusions", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "expired-milk",
        name: "Expired milk",
        normalizedName: "expired milk",
        estimatedExpirationAt: new Date("2026-05-04T00:00:00.000Z"),
      }),
      pantryRow({
        id: "stale-spinach",
        name: "Stale spinach",
        normalizedName: "stale spinach",
        eventTime: new Date("2026-03-01T12:00:00.000Z"),
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
    ]).run();

    expect(result.primary).toEqual([]);
    expect(result.supporting).toEqual([]);
    expect(result.risky.map((item) => [item.id, item.reasons])).toEqual([
      ["expired-milk", ["expired"]],
      ["stale-spinach", ["stale"]],
    ]);
    expect(result.summary.resultClass).toBe("no_safe_candidates");
  });

  test("includeRisky includes unknown freshness separately and respects the safe candidate limit", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "salmon-b",
          name: "B salmon",
          normalizedName: "b salmon",
          estimatedExpirationAt: new Date("2026-05-06T12:00:00.000Z"),
        }),
        pantryRow({
          id: "salmon-a",
          name: "A salmon",
          normalizedName: "a salmon",
          estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
        }),
        pantryRow({
          id: "tahini",
          name: "Tahini",
          normalizedName: "tahini",
          estimatedExpirationAt: null,
        }),
      ],
      userActor,
      { includeRisky: true, limit: 1 },
    ).run();

    expect(result.primary.map((item) => item.id)).toEqual(["salmon-a"]);
    expect(result.supporting).toEqual([]);
    expect(result.risky.map((item) => [item.id, item.reasons])).toEqual([
      ["tahini", ["unknown_freshness"]],
    ]);
  });

  test("fails closed before persistence for anonymous actors and missing household context", async () => {
    const anonymous = createInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createInvocation(authenticatedAuth({ household: undefined }), []);

    const anonymousExit = await anonymous.runExit();
    const missingHouseholdExit = await missingHousehold.runExit();

    expect(anonymous.listedHouseholds).toEqual([]);
    expect(missingHousehold.listedHouseholds).toEqual([]);
    expect(anonymousExit._tag).toBe("Failure");
    expect(missingHouseholdExit._tag).toBe("Failure");
    if (anonymousExit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(anonymousExit.cause))).toMatchObject({
        problem: { code: "auth.unauthenticated" },
      });
    }
    if (missingHouseholdExit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(missingHouseholdExit.cause))).toMatchObject({
        problem: { code: "auth.missing_household_context" },
      });
    }
  });

  test("records deterministic cookable provenance telemetry", async () => {
    const invocation = createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
    ]);

    await invocation.run();

    expect(invocation.entries).toContainEqual(
      expect.objectContaining({
        level: "info",
        message: "pantry.cookable.list",
        details: expect.objectContaining({
          actionName: "pantry.cookable.list",
          householdId: "hh-1",
          primaryCount: 1,
          resultClass: "ok",
        }),
      }),
    );
  });
});
