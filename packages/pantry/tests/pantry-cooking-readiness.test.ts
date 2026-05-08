import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import { pantryCookingHandoffResultFromRows } from "@repo/pantry/actions/pantry-cooking-handoff";
import { createPantryCookingReadinessAction } from "@repo/pantry/actions/pantry-cooking-readiness";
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
    source: "packages/pantry/tests/pantry-cooking-readiness.test.ts",
    correlationId: "corr-cooking-readiness",
    idempotencyKey: "idem-cooking-readiness",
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

const createReadinessInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingReadinessAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const { context, entries, intent } = createContext(
    auth,
    actor,
    "pantry.cooking.readiness",
    input,
  );

  return {
    entries,
    listedHouseholds,
    run: () => Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
    runExit: () =>
      Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context)),
  };
};

const createHandoff = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingHandoffResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-readiness",
      householdId: "hh-1",
      now: new Date("2026-05-05T12:00:00.000Z"),
    },
    input,
  );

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
  "recipe recommendation",
];

describe("pantry.cooking.readiness", () => {
  test("derives ready-to-cook readiness from the exact F14 handoff for matching options", async () => {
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
    const handoff = createHandoff(rows, input);
    const readiness = await createReadinessInvocation(
      authenticatedAuth(),
      rows,
      userActor,
      input,
    ).run();

    expect(handoff.resultClass).toBe("ready");
    expect(readiness).toMatchObject({
      readinessClass: "ready_to_cook",
      handoffResultClass: handoff.resultClass,
      safeCount: handoff.safeToUse.length,
      checkFirstCount: handoff.checkFirst.length,
      anchorName: handoff.packet.anchorName,
      companionNames: handoff.packet.companionNames,
      checkFirstNames: handoff.packet.avoidNames,
      detailRoute: "/pantry/cookable/handoff",
      sourceActionName: "pantry.cooking.handoff",
      provenance: {
        actionName: "pantry.cooking.readiness",
        sourceActionName: "pantry.cooking.handoff",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-readiness",
      },
    });
    expect(rowIds(handoff.safeToUse)).toEqual(["salmon", "carrots", "rice"]);
    expect(readiness.summary).toBe(
      "Ready: Salmon with Carrots and Rice; check first: Spinach. No recipe generated.",
    );
    for (const word of forbiddenOutputWords) {
      expect(JSON.stringify(readiness).toLowerCase()).not.toContain(word);
    }
  });

  test("classifies support-only, no-safe, empty, limit, and include-risky states without changing F14 membership", async () => {
    const supportRows = [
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
    ];
    const riskyRows = [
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
    ];
    const includeRiskyRows = [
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
    ];

    const support = await createReadinessInvocation(authenticatedAuth(), supportRows).run();
    const risky = await createReadinessInvocation(authenticatedAuth(), riskyRows).run();
    const empty = await createReadinessInvocation(authenticatedAuth(), []).run();
    const includeRisky = await createReadinessInvocation(
      authenticatedAuth(),
      includeRiskyRows,
      userActor,
      { includeRisky: true },
    ).run();

    expect(support.readinessClass).toBe("support_only_ready");
    expect(support.handoffResultClass).toBe(createHandoff(supportRows).resultClass);
    expect(support.summary).toBe(
      "Ready support only: Rice with Canned beans; no urgent cook-first item. No recipe generated.",
    );

    expect(risky.readinessClass).toBe("inspect_first");
    expect(risky.handoffResultClass).toBe(createHandoff(riskyRows).resultClass);
    expect(risky.safeCount).toBe(0);
    expect(risky.checkFirstNames).toEqual(["Milk", "Spinach"]);
    expect(risky.summary).toBe(
      "Inspect first: Milk and Spinach need pantry checks before cooking. No recipe generated.",
    );

    expect(empty.readinessClass).toBe("empty");
    expect(empty.handoffResultClass).toBe("empty");
    expect(empty.safeCount).toBe(0);
    expect(empty.checkFirstCount).toBe(0);
    expect(empty.summary).toBe("No active pantry items. No recipe generated.");

    expect(includeRisky.readinessClass).toBe("support_only_ready");
    expect(includeRisky.anchorName).toBe("Rice");
    expect(includeRisky.companionNames).toEqual([]);
    expect(includeRisky.checkFirstNames).toEqual(["Tahini"]);
    expect(includeRisky.safeCount).toBe(1);
    expect(includeRisky.checkFirstCount).toBe(1);
  });

  test("fails closed before persistence for anonymous actors and missing household context", async () => {
    const anonymous = createReadinessInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createReadinessInvocation(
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
