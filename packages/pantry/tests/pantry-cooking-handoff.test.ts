import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { createPantryCookingHandoffAction } from "@repo/pantry/actions/pantry-cooking-handoff";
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
    source: "packages/pantry/tests/pantry-cooking-handoff.test.ts",
    correlationId: "corr-cooking-handoff",
    idempotencyKey: "idem-cooking-handoff",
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

const createHandoffInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingHandoffAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const { context, entries, intent } = createContext(auth, actor, "pantry.cooking.handoff", input);

  return {
    entries,
    listedHouseholds,
    run: () => Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
    runExit: () =>
      Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context)),
  };
};

const createExplanation = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) => {
  const action = createPantrySeedExplainAction({ listContents: async () => [...rows] });
  const { context, intent } = createContext(
    authenticatedAuth(),
    userActor,
    "pantry.seed.explain",
    input,
  );

  return Effect.runPromise(provideActionContext(invokeAction(action, intent), context));
};

const rowIds = <T extends { readonly id?: string }>(items: readonly T[]) =>
  items.map((item) => item.id);

const forbiddenOutputWords = [
  "shopping",
  "grocery",
  "groceries",
  "missing ingredient",
  "calorie",
  "nutrition",
  "allergy",
  "dietary guarantee",
  "meal plan",
  "purchase",
];

describe("pantry.cooking.handoff", () => {
  test("builds a ready recipe-free handoff from the F13 seed explanation without changing seed membership", async () => {
    const rows = [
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
    ];

    const explanation = await createExplanation(rows);
    const handoff = await createHandoffInvocation(authenticatedAuth(), rows).run();

    expect(handoff.resultClass).toBe("ready");
    expect(handoff.seed.anchor?.id).toBe(explanation.anchor?.id);
    expect(rowIds(handoff.seed.companions)).toEqual(rowIds(explanation.companions));
    expect(rowIds(handoff.safeToUse)).toEqual(["salmon", "carrots", "rice"]);
    expect(handoff.handoff).toContain("Start from Salmon");
    expect(handoff.handoff).toContain("safe companions: Carrots, Rice");
    expect(handoff.handoff).toContain("No recipe generated");
    expect(handoff.provenance).toEqual({
      actionName: "pantry.cooking.handoff",
      sourceActionName: "pantry.seed.explain",
      seedActionName: "pantry.cookable.seed",
      actorId: "user-1",
      householdId: "hh-1",
      correlationId: "corr-cooking-handoff",
    });
    for (const word of forbiddenOutputWords) {
      expect(JSON.stringify(handoff).toLowerCase()).not.toContain(word);
    }
  });

  test("preserves F13 rationale, excluded reasons, selection rules, and limit semantics", async () => {
    const rows = [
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
    ];

    const input = { limit: 3 };
    const explanation = await createExplanation(rows, input);
    const handoff = await createHandoffInvocation(
      authenticatedAuth(),
      rows,
      userActor,
      input,
    ).run();

    expect(handoff.resultClass).toBe(explanation.resultClass);
    expect(handoff.rationale.anchorReason).toEqual(explanation.anchorReason);
    expect(handoff.rationale.companionReasons).toEqual(explanation.companionReasons);
    expect(handoff.rationale.excludedReasons).toEqual(explanation.excludedReasons);
    expect(handoff.rationale.selectionRules).toEqual(explanation.selectionRules);
    expect(rowIds(handoff.safeToUse)).toEqual(["salmon", "chicken", "rice"]);
    expect(rowIds(handoff.checkFirst)).toEqual(["milk", "spinach"]);
    expect(handoff.packet.avoidNames).toEqual(["Milk", "Spinach"]);
    expect(new Set(rowIds(handoff.safeToUse)).size).toBe(handoff.safeToUse.length);
  });

  test("renders support-only, no-safe, empty, and include-risky states without promoting risky items", async () => {
    const supportOnly = await createHandoffInvocation(authenticatedAuth(), [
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
    const noSafe = await createHandoffInvocation(authenticatedAuth(), [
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
    ]).run();
    const empty = await createHandoffInvocation(authenticatedAuth(), []).run();
    const includeRisky = await createHandoffInvocation(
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

    expect(supportOnly.resultClass).toBe("support_only");
    expect(supportOnly.seed.anchor?.id).toBe("rice");
    expect(supportOnly.handoff).toContain("No urgent cook-first item");
    expect(supportOnly.packet.reasonSummary).toContain("fresh support only");
    expect(supportOnly.packet.reasonSummary).toContain("not a recipe recommendation");

    expect(noSafe.resultClass).toBe("no_safe_candidates");
    expect(noSafe.safeToUse).toEqual([]);
    expect(noSafe.seed.anchor).toBeNull();
    expect(rowIds(noSafe.checkFirst)).toEqual(["milk", "spinach"]);

    expect(empty.resultClass).toBe("empty");
    expect(empty.safeToUse).toEqual([]);
    expect(empty.checkFirst).toEqual([]);
    expect(empty.handoff).toBe("No active pantry items to hand off. No recipe generated.");

    expect(includeRisky.seed.anchor?.id).toBe("rice");
    expect(rowIds(includeRisky.safeToUse)).toEqual(["rice"]);
    expect(rowIds(includeRisky.checkFirst)).toEqual(["tahini"]);
    expect(includeRisky.checkFirst[0]?.reasons).toEqual(["unknown_freshness"]);
    expect(includeRisky.packet.avoidNames).toEqual(["Tahini"]);
  });

  test("fails closed before persistence for anonymous actors and missing household context", async () => {
    const anonymous = createHandoffInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createHandoffInvocation(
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
