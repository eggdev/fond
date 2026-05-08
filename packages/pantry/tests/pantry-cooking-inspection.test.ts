import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  createPantryCookingInspectionAction,
  pantryCookingInspectionResultFromReadiness,
} from "@repo/pantry/actions/pantry-cooking-inspection";
import { pantryCookingReadinessResultFromRows } from "@repo/pantry/actions/pantry-cooking-readiness";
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
    source: "packages/pantry/tests/pantry-cooking-inspection.test.ts",
    correlationId: "corr-cooking-inspection",
    idempotencyKey: "idem-cooking-inspection",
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

const createInspectionInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingInspectionAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const { context, entries, intent } = createContext(
    auth,
    actor,
    "pantry.cooking.inspection",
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

const readinessFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingReadinessResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-inspection",
      householdId: "hh-1",
      now: new Date("2026-05-05T12:00:00.000Z"),
    },
    input,
  );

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
  "cooking session",
];

describe("pantry.cooking.inspection", () => {
  test("derives no-inspection-needed output directly from F15 readiness parity", async () => {
    const rows = [
      pantryRow({
        id: "rice",
        name: "Rice",
        normalizedName: "rice",
        category: "grain",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
      pantryRow({
        id: "carrots",
        name: "Carrots",
        normalizedName: "carrots",
        category: "produce.root",
        estimatedExpirationAt: new Date("2026-05-18T00:00:00.000Z"),
      }),
      pantryRow({
        id: "salmon",
        name: "Salmon",
        normalizedName: "salmon",
        category: "protein.seafood",
        estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      }),
    ];
    const input = { limit: 3 };
    const readiness = readinessFromRows(rows, input);
    const inspection = await createInspectionInvocation(
      authenticatedAuth(),
      rows,
      userActor,
      input,
    ).run();

    expect(inspection).toMatchObject({
      inspectionClass: "no_inspection_needed",
      readinessClass: readiness.readinessClass,
      handoffResultClass: readiness.handoffResultClass,
      safeCount: readiness.safeCount,
      checkFirstCount: readiness.checkFirstCount,
      safeHandoff: {
        anchorName: readiness.anchorName,
        companionNames: readiness.companionNames,
      },
      inspectionItems: [],
      checklist: [],
      readinessRoute: "/pantry/cookable/readiness",
      detailRoute: "/pantry/cookable/handoff",
      sourceActionName: "pantry.cooking.readiness",
      provenance: {
        actionName: "pantry.cooking.inspection",
        sourceActionName: "pantry.cooking.readiness",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-inspection",
      },
    });
    expect(inspection.summary).toBe(
      "No pantry inspection needed before cooking: Salmon with Carrots and Rice. No recipe generated.",
    );
  });

  test("recommends or requires deterministic inspection items from F15 check-first names only", async () => {
    const readyWithWarningsRows = [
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
        id: "spinach",
        name: "Spinach",
        normalizedName: "spinach",
        confidence: 0.2,
        eventTime: new Date("2026-03-01T12:00:00.000Z"),
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
    ];
    const riskyOnlyRows = [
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
      pantryRow({
        id: "beans",
        name: "Canned beans",
        normalizedName: "canned beans",
        estimatedExpirationAt: new Date("2026-06-01T00:00:00.000Z"),
      }),
    ];

    const recommended = await createInspectionInvocation(
      authenticatedAuth(),
      readyWithWarningsRows,
    ).run();
    const required = await createInspectionInvocation(authenticatedAuth(), riskyOnlyRows).run();
    const supportRecommended = await createInspectionInvocation(
      authenticatedAuth(),
      includeRiskyRows,
      userActor,
      { includeRisky: true },
    ).run();

    expect(recommended.inspectionClass).toBe("inspection_recommended");
    expect(recommended.safeHandoff).toEqual({ anchorName: "Salmon", companionNames: ["Rice"] });
    expect(recommended.inspectionItems).toEqual([
      {
        name: "Spinach",
        position: 1,
        instruction: "Inspect pantry evidence before cooking with this item.",
      },
    ]);
    expect(recommended.checklist).toEqual([
      "1. Spinach — inspect pantry evidence before cooking with this item",
    ]);
    expect(recommended.summary).toBe(
      "Inspect 1 pantry item before cooking: Spinach. Safe handoff still available: Salmon with Rice. No recipe generated.",
    );

    expect(required.inspectionClass).toBe("inspection_required");
    expect(required.readinessClass).toBe("inspect_first");
    expect(required.safeCount).toBe(0);
    expect(required.inspectionItems.map((item) => item.name)).toEqual(["Milk", "Spinach"]);
    expect(required.summary).toBe(
      "Inspect 2 pantry items before cooking: Milk and Spinach. No safe handoff is ready. No recipe generated.",
    );

    expect(supportRecommended.inspectionClass).toBe("inspection_recommended");
    expect(supportRecommended.readinessClass).toBe("support_only_ready");
    expect(supportRecommended.safeHandoff).toEqual({
      anchorName: "Rice",
      companionNames: ["Canned beans"],
    });
    expect(supportRecommended.inspectionItems.map((item) => item.name)).toEqual(["Tahini"]);

    for (const result of [recommended, required, supportRecommended]) {
      const output = JSON.stringify(result).toLowerCase();
      for (const word of forbiddenOutputWords) {
        expect(output).not.toContain(word);
      }
    }
  });

  test("empty and auth failures preserve F15 fail-closed behavior before persistence", async () => {
    const empty = await createInspectionInvocation(authenticatedAuth(), []).run();
    const anonymous = createInspectionInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createInspectionInvocation(
      authenticatedAuth({ household: undefined }),
      [],
    );

    expect(empty.inspectionClass).toBe("empty");
    expect(empty.readinessClass).toBe("empty");
    expect(empty.summary).toBe("No active pantry items to inspect. No recipe generated.");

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

  test("pure conversion preserves parity with F15 readiness fields", () => {
    const rows = [
      pantryRow({
        id: "rice",
        name: "Rice",
        normalizedName: "rice",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
      pantryRow({
        id: "tahini",
        name: "Tahini",
        normalizedName: "tahini",
        estimatedExpirationAt: null,
      }),
    ];
    const readiness = readinessFromRows(rows, { includeRisky: true, limit: 1 });
    const inspection = pantryCookingInspectionResultFromReadiness(readiness);

    expect(inspection.readinessClass).toBe(readiness.readinessClass);
    expect(inspection.handoffResultClass).toBe(readiness.handoffResultClass);
    expect(inspection.safeCount).toBe(readiness.safeCount);
    expect(inspection.checkFirstCount).toBe(readiness.checkFirstCount);
    expect(inspection.safeHandoff.anchorName).toBe(readiness.anchorName);
    expect(inspection.safeHandoff.companionNames).toEqual([...readiness.companionNames]);
    expect(inspection.inspectionItems.map((item) => item.name)).toEqual([
      ...readiness.checkFirstNames,
    ]);
  });
});
