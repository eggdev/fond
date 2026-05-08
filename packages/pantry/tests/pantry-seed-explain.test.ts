import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createPantryCookableSeedAction } from "@repo/pantry/actions/pantry-cookable-seed";
import { createPantrySeedExplainAction } from "@repo/pantry/actions/pantry-seed-explain";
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

const createContext = (
  auth: AuthContext,
  actor: Actor,
  actionName: string,
  input: PantryCookableSeedInput,
) => {
  const intent = createActionIntent({
    name: actionName,
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-seed-explain.test.ts",
    correlationId: "corr-seed-explain",
    idempotencyKey: "idem-seed-explain",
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

  return { context, entries, intent };
};

const createExplainInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantrySeedExplainAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const { context, entries, intent } = createContext(auth, actor, "pantry.seed.explain", input);

  return {
    entries,
    listedHouseholds,
    run: () => Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
    runExit: () =>
      Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context)),
  };
};

const createSeedInvocation = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) => {
  const action = createPantryCookableSeedAction({ listContents: async () => [...rows] });
  const { context, intent } = createContext(
    authenticatedAuth(),
    userActor,
    "pantry.cookable.seed",
    input,
  );

  return Effect.runPromise(provideActionContext(invokeAction(action, intent), context));
};

const assertSeedParity = async (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) => {
  const seed = await createSeedInvocation(rows, input);
  const explanation = await createExplainInvocation(
    authenticatedAuth(),
    rows,
    userActor,
    input,
  ).run();

  expect(explanation.resultClass).toBe(seed.resultClass);
  expect(explanation.anchor?.id ?? null).toBe(seed.anchor?.id ?? null);
  expect(explanation.companions.map((item) => item.id)).toEqual(
    seed.companions.map((item) => item.id),
  );
  expect(explanation.checkFirst.map((item) => [item.id, item.reasons])).toEqual(
    seed.checkFirst.map((item) => [item.id, item.reasons]),
  );

  return explanation;
};

describe("pantry.seed.explain", () => {
  test("explains a ready use-soon anchor with fresh support and seed provenance", async () => {
    const result = await assertSeedParity([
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
    ]);

    expect(result.resultClass).toBe("ready");
    expect(result.anchor?.id).toBe("salmon");
    expect(result.anchorReason).toMatchObject({ itemId: "salmon", reasons: ["use_soon"] });
    expect(result.anchorReason?.explanation.toLowerCase()).toContain("safe and use-soon");
    expect(result.companionReasons.map((reason) => [reason.item.id, reason.reasons])).toEqual([
      ["carrots", ["fresh"]],
      ["rice", ["fresh"]],
    ]);
    expect(result.explanation.toLowerCase()).not.toContain("recipe");
    expect(result.explanation.toLowerCase()).not.toContain("instructions");
    expect(result.provenance).toEqual({
      actionName: "pantry.seed.explain",
      seedActionName: "pantry.cookable.seed",
      actorId: "user-1",
      householdId: "hh-1",
      correlationId: "corr-seed-explain",
    });
  });

  test("explains why a higher-priority safe focus item beat another focus item without duplicates", async () => {
    const result = await assertSeedParity([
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
    ]);

    expect(result.anchor?.id).toBe("salmon");
    expect(result.companionReasons.map((reason) => reason.item.id)).toEqual(["chicken", "rice"]);
    expect(result.companionReasons[0]?.explanation.toLowerCase()).toContain("ranked after salmon");
    expect(result.companionReasons.map((reason) => reason.item.id)).not.toContain(
      result.anchor?.id,
    );
  });

  test("explains support-only seeds as no urgent cook-first item", async () => {
    const result = await assertSeedParity([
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
    ]);

    expect(result.resultClass).toBe("support_only");
    expect(result.anchor?.id).toBe("rice");
    expect(result.anchorReason?.reasons).toEqual(["fresh", "no_urgent_cook_first"]);
    expect(result.anchorReason?.explanation.toLowerCase()).toContain("no urgent cook-first item");
    expect(result.companionReasons.map((reason) => reason.item.id)).toEqual(["beans"]);
  });

  test("keeps risky expired stale low-confidence and unknown-freshness items only in excluded reasons", async () => {
    const result = await assertSeedParity(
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
      { includeRisky: true },
    );

    expect(result.anchor?.id).toBe("salmon");
    expect(result.companionReasons.map((reason) => reason.item.id)).not.toContain("milk");
    expect(result.companionReasons.map((reason) => reason.item.id)).not.toContain("spinach");
    expect(result.companionReasons.map((reason) => reason.item.id)).not.toContain("tahini");
    expect(result.excludedReasons.map((reason) => [reason.item.id, reason.reasons])).toEqual([
      ["milk", ["expired"]],
      ["spinach", ["low_confidence", "stale"]],
      ["tahini", ["unknown_freshness"]],
    ]);
  });

  test("explains no safe candidates and empty without recipes or groceries", async () => {
    const riskyOnly = await assertSeedParity([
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
    ]);
    const empty = await assertSeedParity([]);

    expect(riskyOnly.resultClass).toBe("no_safe_candidates");
    expect(riskyOnly.anchor).toBeNull();
    expect(riskyOnly.anchorReason).toBeNull();
    expect(riskyOnly.companionReasons).toEqual([]);
    expect(riskyOnly.excludedReasons.map((reason) => reason.item.id)).toEqual([
      "expired-milk",
      "stale-spinach",
    ]);
    expect(riskyOnly.explanation.toLowerCase()).not.toContain("grocery");
    expect(riskyOnly.explanation.toLowerCase()).not.toContain("recipe");
    expect(empty.resultClass).toBe("empty");
    expect(empty.anchor).toBeNull();
    expect(empty.anchorReason).toBeNull();
    expect(empty.companionReasons).toEqual([]);
    expect(empty.excludedReasons).toEqual([]);
    expect(empty.explanation).toBe("No active pantry items to explain.");
  });

  test("documents limit semantics while preserving excluded warnings", async () => {
    const result = await assertSeedParity(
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
      { limit: 3 },
    );

    expect(result.anchor?.id).toBe("salmon");
    expect(result.companionReasons.map((reason) => reason.item.id)).toEqual(["rice", "carrots"]);
    expect(result.excludedReasons.map((reason) => reason.item.id)).toEqual(["milk", "spinach"]);
    expect(result.selectionRules).toContain(
      "limit applies to anchor plus companions only; excluded warnings remain separate",
    );
  });

  test("includeRisky explains unknown freshness without promoting it", async () => {
    const result = await assertSeedParity(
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
      { includeRisky: true },
    );

    expect(result.anchor?.id).toBe("rice");
    expect(result.excludedReasons).toHaveLength(1);
    expect(result.excludedReasons[0]).toMatchObject({
      item: { id: "tahini" },
      reasons: ["unknown_freshness"],
    });
    expect(result.companionReasons.map((reason) => reason.item.id)).not.toContain("tahini");
  });

  test("fails closed before persistence for anonymous actors and missing household context", async () => {
    const anonymous = createExplainInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createExplainInvocation(
      authenticatedAuth({ household: undefined }),
      [],
    );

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
});
