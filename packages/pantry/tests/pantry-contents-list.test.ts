import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";
import { createPantryContentsListAction } from "@repo/pantry/actions/pantry-contents-list";
import type { PantryContentsListInput } from "@repo/pantry/contracts/pantry-contents-list-input";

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
  input: PantryContentsListInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryContentsListAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const intent = createActionIntent({
    name: "pantry.contents.list",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-contents-list.test.ts",
    idempotencyKey: "idem-list",
    correlationId: "corr-list",
    requestedAt: "2026-05-05T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { entries, logger } = createActionLogger();
  const { spans, tracer } = createActionTracer();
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
    spans,
  };
};

describe("pantry.contents.list authorization", () => {
  test("lists through the current household context only", async () => {
    const invocation = createInvocation(authenticatedAuth(), [
      pantryRow({ id: "milk", householdId: "hh-1", normalizedName: "milk" }),
    ]);

    const result = await invocation.run();

    expect(invocation.listedHouseholds).toEqual(["hh-1"]);
    expect(result.items.map((item) => item.householdId)).toEqual(["hh-1"]);
    expect(result.provenance).toMatchObject({
      actionName: "pantry.contents.list",
      actorId: "user-1",
      householdId: "hh-1",
      correlationId: "corr-list",
    });
  });

  test("fails closed when household context is absent", async () => {
    const invocation = createInvocation(
      authenticatedAuth({
        household: undefined,
      }),
      [],
    );

    const exit = await invocation.runExit();

    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          code: "auth.missing_household_context",
        },
      });
    }
  });

  test("requires an authenticated actor", async () => {
    const invocation = createInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });

    const exit = await invocation.runExit();

    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          code: "auth.unauthenticated",
        },
      });
    }
  });
});

describe("pantry.contents.list response", () => {
  test("returns an empty pantry envelope", async () => {
    const invocation = createInvocation(authenticatedAuth(), []);

    const result = await invocation.run();

    expect(result).toMatchObject({
      items: [],
      summary: {
        itemCount: 0,
        lowConfidenceCount: 0,
        staleCount: 0,
        resultClass: "empty",
      },
    });
  });

  test("marks low-confidence and stale items without dropping them", async () => {
    const invocation = createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "stale-low",
        name: "Old oats",
        normalizedName: "old oats",
        confidence: 0.4,
        eventTime: new Date("2026-03-01T12:00:00.000Z"),
      }),
      pantryRow({
        id: "fresh-high",
        name: "Milk",
        normalizedName: "milk",
        confidence: 0.9,
        eventTime: new Date("2026-05-04T12:00:00.000Z"),
      }),
    ]);

    const result = await invocation.run();

    expect(result.items).toMatchObject([
      {
        id: "stale-low",
        signals: {
          lowConfidence: true,
          stale: true,
        },
      },
      {
        id: "fresh-high",
        signals: {
          lowConfidence: false,
          stale: false,
        },
      },
    ]);
    expect(result.items[0].signals.effectiveConfidence).toBeLessThan(0.4);
    expect(result.summary).toMatchObject({
      itemCount: 2,
      lowConfidenceCount: 1,
      staleCount: 1,
      resultClass: "attention_needed",
    });
  });

  test("maps expiration dates to deterministic freshness status and summary counts", async () => {
    const invocation = createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "expired",
        name: "Old spinach",
        normalizedName: "old spinach",
        estimatedExpirationAt: new Date("2026-05-04T00:00:00.000Z"),
      }),
      pantryRow({
        id: "use-soon",
        name: "Spinach",
        normalizedName: "spinach",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
      pantryRow({
        id: "fresh",
        name: "Kale",
        normalizedName: "kale",
        estimatedExpirationAt: new Date("2026-05-12T00:00:00.000Z"),
      }),
      pantryRow({
        id: "unknown",
        name: "Soy sauce",
        normalizedName: "soy sauce",
        category: null,
        estimatedExpirationAt: null,
      }),
    ]);

    const result = await invocation.run();

    expect(result.items.map((item) => [item.id, item.signals.freshnessStatus])).toEqual([
      ["expired", "expired"],
      ["use-soon", "use_soon"],
      ["fresh", "fresh"],
      ["unknown", "unknown"],
    ]);
    expect(result.items[1].estimatedExpirationAt).toBe("2026-05-06T00:00:00.000Z");
    expect(result.summary).toMatchObject({
      freshness: {
        expiredCount: 1,
        useSoonCount: 1,
        unknownCount: 1,
      },
      resultClass: "attention_needed",
    });
  });

  test("filters use-soon expired and unknown freshness without guessing", async () => {
    const rows = [
      pantryRow({
        id: "expired",
        name: "Old spinach",
        normalizedName: "old spinach",
        estimatedExpirationAt: new Date("2026-05-04T00:00:00.000Z"),
      }),
      pantryRow({
        id: "use-soon",
        name: "Spinach",
        normalizedName: "spinach",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
      pantryRow({
        id: "fresh",
        name: "Kale",
        normalizedName: "kale",
        estimatedExpirationAt: new Date("2026-05-12T00:00:00.000Z"),
      }),
      pantryRow({
        id: "unknown",
        name: "Soy sauce",
        normalizedName: "soy sauce",
        estimatedExpirationAt: null,
      }),
    ];

    const useSoon = await createInvocation(authenticatedAuth(), rows, userActor, {
      attention: "use_soon",
    }).run();
    const expired = await createInvocation(authenticatedAuth(), rows, userActor, {
      attention: "expired",
    }).run();
    const unknown = await createInvocation(authenticatedAuth(), rows, userActor, {
      attention: "unknown",
    }).run();

    expect(useSoon.items.map((item) => item.id)).toEqual(["use-soon"]);
    expect(useSoon.summary).toMatchObject({
      itemCount: 1,
      freshness: { useSoonCount: 1, expiredCount: 0, unknownCount: 0 },
      resultClass: "attention_needed",
    });
    expect(expired.items.map((item) => item.id)).toEqual(["expired"]);
    expect(unknown.items.map((item) => item.id)).toEqual(["unknown"]);
  });

  test("filters low-confidence stale category and query over scoped active rows", async () => {
    const rows = [
      pantryRow({
        id: "spinach",
        name: "Spinach",
        normalizedName: "spinach",
        category: "produce.leafy",
        confidence: 0.6,
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
      pantryRow({
        id: "kale",
        name: "Kale",
        normalizedName: "kale",
        category: "produce.leafy",
        confidence: 0.95,
      }),
      pantryRow({
        id: "old-oats",
        name: "Old oats",
        normalizedName: "old oats",
        category: "grain",
        eventTime: new Date("2026-03-01T12:00:00.000Z"),
      }),
      pantryRow({
        id: "other-household-spinach",
        householdId: "hh-2",
        name: "Spinach leak",
        normalizedName: "spinach leak",
        category: "produce.leafy",
      }),
      pantryRow({
        id: "removed-spinach",
        name: "Removed spinach",
        normalizedName: "removed spinach",
        category: "produce.leafy",
        removedAt: new Date("2026-05-05T11:00:00.000Z"),
      }),
    ];

    const composed = await createInvocation(authenticatedAuth(), rows, userActor, {
      category: "PRODUCE.LEAFY",
      query: "spin",
    }).run();
    const lowConfidence = await createInvocation(authenticatedAuth(), rows, userActor, {
      attention: "low_confidence",
    }).run();
    const stale = await createInvocation(authenticatedAuth(), rows, userActor, {
      attention: "stale",
    }).run();

    expect(composed.items.map((item) => item.id)).toEqual(["spinach"]);
    expect(composed.provenance.householdId).toBe("hh-1");
    expect(lowConfidence.items.map((item) => item.id)).toEqual(["spinach"]);
    expect(stale.items.map((item) => item.id)).toEqual(["old-oats"]);
  });

  test("records list telemetry with household scope and result class", async () => {
    const invocation = createInvocation(authenticatedAuth(), [
      pantryRow({
        id: "low",
        confidence: 0.5,
      }),
    ]);

    await invocation.run();

    expect(invocation.entries).toContainEqual(
      expect.objectContaining({
        level: "info",
        message: "pantry.contents.list",
        details: expect.objectContaining({
          actionName: "pantry.contents.list",
          correlationId: "corr-list",
          householdId: "hh-1",
          itemCount: 1,
          lowConfidenceCount: 1,
          resultClass: "attention_needed",
          staleCount: 0,
        }),
      }),
    );
    expect(invocation.spans).toContainEqual(
      expect.objectContaining({
        name: "pantry.contents.list",
        attributes: expect.objectContaining({
          "request.correlation_id": "corr-list",
        }),
      }),
    );
  });
});
