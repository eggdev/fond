import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createPantryCookableSeedAction } from "@repo/pantry/actions/pantry-cookable-seed";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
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
  household: { householdId: "hh-1", role: "member" },
  subject: { id: "user-1", kind: "user" },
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
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookableSeedAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const intent = createActionIntent({
    name: "pantry.cookable.seed",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cookable-seed.test.ts",
    correlationId: "corr-cookable-seed",
    idempotencyKey: "idem-cookable-seed",
    requestedAt: "2026-05-05T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { entries, logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor,
    auth,
    clock: { now: () => new Date("2026-05-05T12:00:00.000Z") },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, { receivedAt: "2026-05-05T12:00:00.000Z" }),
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

describe("pantry.cookable.seed", () => {
  test("builds a ready seed with use-soon anchor before deterministic companions", async () => {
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
    expect(result.anchor?.id).toBe("salmon");
    expect(result.companions.map((item) => item.id)).toEqual(["carrots", "rice"]);
    expect(result.seed.toLowerCase()).toContain("start from salmon");
    expect(result.seed.toLowerCase()).not.toContain("recipe");
    expect(result.provenance).toEqual({
      actionName: "pantry.cookable.seed",
      actorId: "user-1",
      householdId: "hh-1",
      correlationId: "corr-cookable-seed",
    });
  });

  test("chooses the highest-priority use-soon anchor and does not duplicate companions", async () => {
    const result = await createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "chicken",
        name: "Chicken",
        normalizedName: "chicken",
        estimatedExpirationAt: new Date("2026-05-07T00:00:00.000Z"),
      }),
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
      pantryRow({
        id: "rice",
        name: "Rice",
        normalizedName: "rice",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
    ]).run();

    expect(result.anchor?.id).toBe("salmon");
    expect(result.companions.map((item) => item.id)).toEqual(["chicken", "rice"]);
    expect(result.companions.map((item) => item.id)).not.toContain(result.anchor?.id);
  });

  test("returns support_only with the first fresh item as anchor when there is no urgent item", async () => {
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
    expect(result.anchor?.id).toBe("rice");
    expect(result.companions.map((item) => item.id)).toEqual(["beans"]);
    expect(result.seed).toBe("No urgent cook-first item. Start from Rice as a safe pantry seed.");
  });

  test("keeps expired stale low-confidence and unknown-freshness items in checkFirst only", async () => {
    const result = await createInvocation(
      authenticatedAuth(),
      [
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
        pantryRow({
          id: "tahini",
          name: "Tahini",
          normalizedName: "tahini",
          estimatedExpirationAt: null,
        }),
      ],
      userActor,
      { includeRisky: true },
    ).run();

    expect(result.anchor?.id).toBe("salmon");
    expect(result.companions.map((item) => item.id)).not.toContain("milk");
    expect(result.companions.map((item) => item.id)).not.toContain("spinach");
    expect(result.companions.map((item) => item.id)).not.toContain("tahini");
    expect(result.checkFirst.map((item) => [item.id, item.reasons])).toEqual([
      ["milk", ["expired"]],
      ["spinach", ["low_confidence", "stale"]],
      ["tahini", ["unknown_freshness"]],
    ]);
  });

  test("returns no_safe_candidates and empty without safe seed ingredients", async () => {
    const riskyOnly = await createInvocation(authenticatedAuth(), [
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
    const empty = await createInvocation(authenticatedAuth(), []).run();

    expect(riskyOnly.resultClass).toBe("no_safe_candidates");
    expect(riskyOnly.anchor).toBeNull();
    expect(riskyOnly.companions).toEqual([]);
    expect(riskyOnly.seed).toBe("No safe pantry seed right now. Check risky items before cooking.");
    expect(empty.resultClass).toBe("empty");
    expect(empty.anchor).toBeNull();
    expect(empty.companions).toEqual([]);
    expect(empty.checkFirst).toEqual([]);
    expect(empty.seed).toBe("No active pantry items to seed.");
  });

  test("limit applies to anchor plus companions while preserving check-first warnings", async () => {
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

    expect(result.anchor?.id).toBe("salmon");
    expect(result.companions.map((item) => item.id)).toEqual(["rice", "carrots"]);
    expect([result.anchor, ...result.companions].filter(Boolean)).toHaveLength(3);
    expect(result.checkFirst.map((item) => item.id)).toEqual(["milk", "spinach"]);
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

  test("records deterministic seed provenance telemetry", async () => {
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
        message: "pantry.cookable.seed",
        details: expect.objectContaining({
          actionName: "pantry.cookable.seed",
          householdId: "hh-1",
          resultClass: "ready",
          companionCount: 0,
        }),
      }),
    );
  });
});
