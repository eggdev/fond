import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  createPantryCookingStatusAction,
  pantryCookingStatusResultFromInspection,
} from "@repo/pantry/actions/pantry-cooking-status";
import { pantryCookingInspectionResultFromRows } from "@repo/pantry/actions/pantry-cooking-inspection";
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

const createContext = (auth: AuthContext, actor: Actor, input: PantryCookableSeedInput) => {
  const intent = createActionIntent({
    name: "pantry.cooking.status",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cooking-status.test.ts",
    correlationId: "corr-cooking-status",
    idempotencyKey: "idem-cooking-status",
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

const createStatusInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingStatusAction({
    listContents: async (input) => {
      listedHouseholds.push(input.householdId);
      return [...rows];
    },
  });
  const { context, entries, intent } = createContext(auth, actor, input);

  return {
    entries,
    listedHouseholds,
    run: () => Effect.runPromise(provideActionContext(invokeAction(action, intent), context)),
    runExit: () =>
      Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context)),
  };
};

const inspectionFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingInspectionResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-status",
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

describe("pantry.cooking.status", () => {
  test("derives ready and ready-with-inspection status from exact F16 inspection parity", async () => {
    const readyRows = [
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
    const warningRows = [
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

    const readyInput = { limit: 3 };
    const readyInspection = inspectionFromRows(readyRows, readyInput);
    const ready = await createStatusInvocation(
      authenticatedAuth(),
      readyRows,
      userActor,
      readyInput,
    ).run();
    const recommendedInspection = inspectionFromRows(warningRows);
    const recommended = await createStatusInvocation(authenticatedAuth(), warningRows).run();

    expect(ready).toMatchObject({
      statusClass: "ready",
      inspectionClass: readyInspection.inspectionClass,
      readinessClass: readyInspection.readinessClass,
      handoffResultClass: readyInspection.handoffResultClass,
      safeCount: readyInspection.safeCount,
      inspectionCount: readyInspection.checkFirstCount,
      safeHandoff: readyInspection.safeHandoff,
      inspectionPreview: [],
      sourceActionName: "pantry.cooking.inspection",
      provenance: {
        actionName: "pantry.cooking.status",
        sourceActionName: "pantry.cooking.inspection",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-status",
      },
    });
    expect(ready.nextReadOnlyCommands).toContain("fond pantry cookable handoff --limit 3");
    expect(ready.nextReadOnlyCommands).not.toContain(
      "fond pantry cookable ready inspect --limit 3",
    );
    expect(ready.summary).toBe(
      "Ready: Salmon with Carrots and Rice is available. No recipe generated.",
    );

    expect(recommended.statusClass).toBe("ready_with_inspection");
    expect(recommended.inspectionClass).toBe(recommendedInspection.inspectionClass);
    expect(recommended.inspectionPreview).toEqual(["Spinach"]);
    expect(recommended.safeHandoff).toEqual({ anchorName: "Salmon", companionNames: ["Rice"] });
    expect(recommended.nextReadOnlyCommands[0]).toBe("fond pantry cookable ready inspect");
    expect(recommended.nextReadOnlyCommands[1]).toBe("fond pantry cookable handoff");
  });

  test("blocked, support-only include-risky, empty, and limit hints remain read-only and F16-derived", async () => {
    const blockedRows = [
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
    const supportRows = [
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

    const blocked = await createStatusInvocation(authenticatedAuth(), blockedRows).run();
    const support = await createStatusInvocation(authenticatedAuth(), supportRows, userActor, {
      includeRisky: true,
      limit: 1,
    }).run();
    const empty = await createStatusInvocation(authenticatedAuth(), []).run();

    expect(blocked.statusClass).toBe("blocked_by_inspection");
    expect(blocked.safeCount).toBe(0);
    expect(blocked.inspectionPreview).toEqual(["Milk", "Spinach"]);
    expect(blocked.nextReadOnlyCommands).toEqual(["fond pantry cookable ready inspect"]);

    expect(support.statusClass).toBe("ready_with_inspection");
    expect(support.readinessClass).toBe("support_only_ready");
    expect(support.safeHandoff).toEqual({ anchorName: "Rice", companionNames: [] });
    expect(support.inspectionPreview).toEqual(["Tahini"]);
    expect(support.nextReadOnlyCommands[0]).toBe(
      "fond pantry cookable ready inspect --limit 1 --include-risky",
    );
    expect(support.summary.toLowerCase()).toContain("pantry support/status");

    expect(empty.statusClass).toBe("empty");
    expect(empty.safeCount).toBe(0);
    expect(empty.inspectionCount).toBe(0);
    expect(empty.inspectionPreview).toEqual([]);
    expect(JSON.stringify(empty.nextReadOnlyCommands).toLowerCase()).not.toContain("grocery");

    for (const result of [blocked, support, empty]) {
      const output = JSON.stringify(result).toLowerCase();
      for (const word of forbiddenOutputWords) {
        expect(output).not.toContain(word);
      }
      expect(output).toContain("no recipe generated");
    }
  });

  test("auth and household failures fail closed before listing pantry contents", async () => {
    const anonymous = createStatusInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createStatusInvocation(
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

  test("pure conversion preserves exact F16 fields without changing membership or ordering", () => {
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
    const inspection = inspectionFromRows(rows, { includeRisky: true, limit: 1 });
    const status = pantryCookingStatusResultFromInspection(inspection, {
      includeRisky: true,
      limit: 1,
    });

    expect(status.inspectionClass).toBe(inspection.inspectionClass);
    expect(status.readinessClass).toBe(inspection.readinessClass);
    expect(status.handoffResultClass).toBe(inspection.handoffResultClass);
    expect(status.safeCount).toBe(inspection.safeCount);
    expect(status.inspectionCount).toBe(inspection.checkFirstCount);
    expect(status.safeHandoff.anchorName).toBe(inspection.safeHandoff.anchorName);
    expect(status.safeHandoff.companionNames).toEqual([...inspection.safeHandoff.companionNames]);
    expect(status.inspectionPreview).toEqual(inspection.inspectionItems.map((item) => item.name));
  });
});
