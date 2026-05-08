import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createPantryCookableExplainAction } from "@repo/pantry/actions/pantry-cookable-explain";
import type { PantryCookableExplainInput } from "@repo/pantry/contracts/pantry-cookable-explain-input";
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
  input: PantryCookableExplainInput = { name: "salmon" },
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookableExplainAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const intent = createActionIntent({
    name: "pantry.cookable.explain",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cookable-explain.test.ts",
    correlationId: "corr-cookable-explain",
    idempotencyKey: "idem-cookable-explain",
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

describe("pantry.cookable.explain", () => {
  test("explains use-soon salmon as safe primary with freshness confidence expiration and provenance", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        category: "protein.seafood",
        confidence: 0.92,
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
    ]).run();

    expect(result).toMatchObject({
      resultClass: "safe_primary",
      item: {
        id: "salmon",
        name: "Salmon",
        freshnessStatus: "use_soon",
        effectiveConfidence: 0.92,
        estimatedExpirationAt: "2026-05-06T00:00:00.000Z",
      },
      matchedCount: 1,
      reasons: [],
      provenance: {
        actionName: "pantry.cookable.explain",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cookable-explain",
      },
    });
    expect(result.explanation.toLowerCase()).toContain("cook-first");
    expect(result.explanation.toLowerCase()).toContain("use-soon");
  });

  test("explains fresh rice as safe supporting good support rather than top cook-first driver", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "rice",
          name: "Rice",
          normalizedName: "rice",
          category: "grain",
          estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
        }),
      ],
      userActor,
      { name: "rice" },
    ).run();

    expect(result.resultClass).toBe("safe_supporting");
    expect(result.reasons).toEqual([]);
    expect(result.explanation.toLowerCase()).toContain("good support");
    expect(result.explanation.toLowerCase()).toContain("not the top cook-first driver");
  });

  test("explains stale low-confidence spinach as check first with both reasons", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "spinach",
          name: "Spinach",
          normalizedName: "spinach",
          confidence: 0.4,
          eventTime: new Date("2026-03-01T12:00:00.000Z"),
          estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
        }),
      ],
      userActor,
      { name: "spinach" },
    ).run();

    expect(result.resultClass).toBe("check_first");
    expect(result.reasons).toEqual(["low_confidence", "stale"]);
    expect(result.explanation.toLowerCase()).toContain("check first");
  });

  test("explains unknown-freshness tahini as check first without promoting it", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "tahini",
          name: "Tahini",
          normalizedName: "tahini",
          estimatedExpirationAt: null,
        }),
      ],
      userActor,
      { name: "tahini" },
    ).run();

    expect(result.resultClass).toBe("check_first");
    expect(result.reasons).toEqual(["unknown_freshness"]);
    expect(result.explanation.toLowerCase()).toContain("check first");
    expect(result.explanation.toLowerCase()).not.toContain("safe");
  });

  test("returns not found for consumed discarded or removed items", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
        removedAt: new Date("2026-05-05T11:00:00.000Z"),
      }),
    ]).run();

    expect(result.resultClass).toBe("not_found");
    expect(result.item).toBeNull();
    expect(result.matchedCount).toBe(0);
    expect(result.explanation).toBe("No active pantry item named salmon was found.");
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

  test("chooses the highest-priority exact normalized match and reports matched count", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "later-salmon",
          name: "Salmon",
          normalizedName: "salmon",
          estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
        }),
        pantryRow({
          id: "soon-salmon",
          name: "Salmon",
          normalizedName: "salmon",
          estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
        }),
      ],
      userActor,
      { name: "  Salmon  " },
    ).run();

    expect(result.item?.id).toBe("soon-salmon");
    expect(result.resultClass).toBe("safe_primary");
    expect(result.matchedCount).toBe(2);
  });
});
