import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createPantryCookableBriefAction } from "@repo/pantry/actions/pantry-cookable-brief";
import type { PantryCookableBriefInput } from "@repo/pantry/contracts/pantry-cookable-brief-input";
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
  input: PantryCookableBriefInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookableBriefAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const intent = createActionIntent({
    name: "pantry.cookable.brief",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cookable-brief.test.ts",
    correlationId: "corr-cookable-brief",
    idempotencyKey: "idem-cookable-brief",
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

describe("pantry.cookable.brief", () => {
  test("builds a ready cooking brief with use-soon focus before deterministic support", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "rice",
        name: "Rice",
        normalizedName: "rice",
        category: "grain",
        quantityEstimate: "2 cups",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
      pantryRow({
        id: "carrots",
        name: "Carrots",
        normalizedName: "carrots",
        category: "produce.root",
        quantityEstimate: "4",
        estimatedExpirationAt: new Date("2026-05-18T00:00:00.000Z"),
      }),
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        category: "protein.seafood",
        quantityEstimate: "1 lb",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
    ]).run();

    expect(result.resultClass).toBe("ready");
    expect(result.focus.map((item) => item.id)).toEqual(["salmon"]);
    expect(result.supporting.map((item) => item.id)).toEqual(["carrots", "rice"]);
    expect(result.brief.toLowerCase()).toContain("focus on salmon");
    expect(result.brief.toLowerCase()).not.toContain("recipe");
    expect(result.provenance).toEqual({
      actionName: "pantry.cookable.brief",
      actorId: "user-1",
      householdId: "hh-1",
      correlationId: "corr-cookable-brief",
    });
  });

  test("returns support_only when there are safe pantry items but no urgent cook-first focus", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "rice",
        name: "Rice",
        normalizedName: "rice",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
      pantryRow({
        id: "beans",
        name: "Canned beans",
        normalizedName: "canned beans",
        estimatedExpirationAt: new Date("2026-06-01T00:00:00.000Z"),
      }),
    ]).run();

    expect(result.resultClass).toBe("support_only");
    expect(result.focus).toEqual([]);
    expect(result.supporting.map((item) => item.id)).toEqual(["rice", "beans"]);
    expect(result.brief).toBe(
      "No urgent cook-first item. Safe support ingredients: Rice, Canned beans.",
    );
  });

  test("keeps expired stale and low-confidence items in checkFirst only", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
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
        confidence: 0.2,
        eventTime: new Date("2026-03-01T12:00:00.000Z"),
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
    ]).run();

    expect(result.focus.map((item) => item.id)).toEqual(["salmon"]);
    expect(result.supporting).toEqual([]);
    expect(result.checkFirst.map((item) => [item.id, item.reasons])).toEqual([
      ["milk", ["expired"]],
      ["spinach", ["low_confidence", "stale"]],
    ]);
  });

  test("returns no_safe_candidates when every active item needs check first", async () => {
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

    expect(result.resultClass).toBe("no_safe_candidates");
    expect(result.focus).toEqual([]);
    expect(result.supporting).toEqual([]);
    expect(result.checkFirst.map((item) => item.id)).toEqual(["expired-milk", "stale-spinach"]);
    expect(result.brief).toBe(
      "No safe pantry candidates right now. Check risky items before cooking.",
    );
    expect(result.brief.toLowerCase()).not.toContain("grocery");
    expect(result.brief.toLowerCase()).not.toContain("recipe");
  });

  test("returns empty when the household has no active pantry items", async () => {
    const result = await createInvocation(authenticatedAuth(), []).run();

    expect(result.resultClass).toBe("empty");
    expect(result.focus).toEqual([]);
    expect(result.supporting).toEqual([]);
    expect(result.checkFirst).toEqual([]);
    expect(result.brief).toBe("No active pantry items to brief.");
  });

  test("limit applies only to safe focus and support while preserving check-first warnings", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "salmon",
          name: "Salmon",
          normalizedName: "salmon",
          estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
        }),
        ...["Rice", "Carrots", "Beans", "Potatoes", "Noodles"].map((name, index) =>
          pantryRow({
            id: name.toLowerCase(),
            name,
            normalizedName: name.toLowerCase(),
            estimatedExpirationAt: new Date(`2026-05-${10 + index}T00:00:00.000Z`),
          }),
        ),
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
          eventTime: new Date("2026-03-01T12:00:00.000Z"),
          estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
        }),
      ],
      userActor,
      { limit: 3 },
    ).run();

    expect(result.focus.map((item) => item.id)).toEqual(["salmon"]);
    expect(result.supporting.map((item) => item.id)).toEqual(["rice", "carrots"]);
    expect(result.focus.length + result.supporting.length).toBe(3);
    expect(result.checkFirst.map((item) => item.id)).toEqual(["milk", "spinach"]);
  });

  test("includeRisky keeps unknown-freshness items in checkFirst and never in safe inputs", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
        pantryRow({
          id: "tahini",
          name: "Tahini",
          normalizedName: "tahini",
          estimatedExpirationAt: null,
        }),
        pantryRow({
          id: "rice",
          name: "Rice",
          normalizedName: "rice",
          estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
        }),
      ],
      userActor,
      { includeRisky: true },
    ).run();

    expect(result.supporting.map((item) => item.id)).toEqual(["rice"]);
    expect(result.focus).toEqual([]);
    expect(result.checkFirst.map((item) => [item.id, item.reasons])).toEqual([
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

  test("records deterministic brief provenance telemetry", async () => {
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
        message: "pantry.cookable.brief",
        details: expect.objectContaining({
          actionName: "pantry.cookable.brief",
          householdId: "hh-1",
          resultClass: "ready",
          focusCount: 1,
        }),
      }),
    );
  });
});
