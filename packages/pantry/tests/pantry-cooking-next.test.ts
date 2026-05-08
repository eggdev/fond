import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  createPantryCookingNextAction,
  pantryCookingNextResultFromExplanation,
} from "@repo/pantry/actions/pantry-cooking-next";
import { pantryCookingStatusExplanationResultFromRows } from "@repo/pantry/actions/pantry-cooking-status-explanation";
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
    name: "pantry.cooking.next",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cooking-next.test.ts",
    correlationId: "corr-cooking-next",
    idempotencyKey: "idem-cooking-next",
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

const createNextInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingNextAction({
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

const explanationFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingStatusExplanationResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-next",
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
  "named recipe",
  "cooking session",
];

describe("pantry.cooking.next", () => {
  test("composes exact F18 fields and selects inspection before handoff for ready-with-inspection", async () => {
    const rows = [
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
    const input = { includeRisky: true, limit: 3 };
    const explanation = explanationFromRows(rows, input);
    const next = await createNextInvocation(authenticatedAuth(), rows, userActor, input).run();

    expect(next).toMatchObject({
      statusClass: explanation.statusClass,
      inspectionClass: explanation.inspectionClass,
      readinessClass: explanation.readinessClass,
      safeHandoff: explanation.safeHandoff,
      inspectionPreview: explanation.inspectionPreview,
      availableReadOnlyCommands: explanation.nextReadOnlyCommands,
      nextStepClass: "inspect_first",
      nextCommand: "fond pantry cookable ready inspect --limit 3 --include-risky",
      nextRoute: "/pantry/cookable/readiness/inspection?limit=3&includeRisky=true",
      sourceActionName: "pantry.cooking.status.explain",
      statusRoute: "/pantry/cookable/status",
      explanationRoute: "/pantry/cookable/status/explain",
      provenance: {
        actionName: "pantry.cooking.next",
        sourceActionName: "pantry.cooking.status.explain",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-next",
      },
    });
    expect(next.whyNext.join(" ").toLowerCase()).toContain("inspect");
    expect(next.whyNext.join(" ").toLowerCase()).toContain("before opening the handoff");
  });

  test("selects handoff for ready, inspection for blocked, and no command for empty", () => {
    const ready = pantryCookingNextResultFromExplanation(
      explanationFromRows(
        [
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
        ],
        { limit: 3 },
      ),
    );
    const blocked = pantryCookingNextResultFromExplanation(
      explanationFromRows([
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
      ]),
    );
    const empty = pantryCookingNextResultFromExplanation(explanationFromRows([]));

    expect(ready.statusClass).toBe("ready");
    expect(ready.nextStepClass).toBe("open_handoff");
    expect(ready.nextCommand).toBe("fond pantry cookable handoff --limit 3");
    expect(ready.nextRoute).toBe("/pantry/cookable/handoff?limit=3");

    expect(blocked.statusClass).toBe("blocked_by_inspection");
    expect(blocked.nextStepClass).toBe("inspect_first");
    expect(blocked.nextCommand).toBe("fond pantry cookable ready inspect");
    expect(blocked.nextRoute).toBe("/pantry/cookable/readiness/inspection");

    expect(empty.statusClass).toBe("empty");
    expect(empty.nextStepClass).toBe("no_read_only_step");
    expect(empty.nextCommand).toBeNull();
    expect(empty.nextRoute).toBeNull();
    expect(empty.whyNext.join(" ").toLowerCase()).toContain("no active pantry items");
  });

  test("preserves support-only and include-risky semantics without recipe grocery mutation or health scope", () => {
    const next = pantryCookingNextResultFromExplanation(
      explanationFromRows(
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
          pantryRow({
            id: "beans",
            name: "Canned beans",
            normalizedName: "canned beans",
            estimatedExpirationAt: new Date("2026-06-01T00:00:00.000Z"),
          }),
        ],
        { includeRisky: true, limit: 1 },
      ),
    );

    expect(next.readinessClass).toBe("support_only_ready");
    expect(next.safeHandoff).toEqual({ anchorName: "Rice", companionNames: [] });
    expect(next.inspectionPreview).toEqual(["Tahini"]);
    expect(next.nextCommand).toBe("fond pantry cookable ready inspect --limit 1 --include-risky");
    expect(next.availableReadOnlyCommands).toEqual([
      "fond pantry cookable ready inspect --limit 1 --include-risky",
      "fond pantry cookable handoff --limit 1 --include-risky",
    ]);
    expect(next.whyNext.join(" ").toLowerCase()).toContain("pantry support/status");
    expect(next.deferredBecause).toEqual([
      "recipe_generation_deferred",
      "grocery_generation_deferred",
      "pantry_mutation_deferred",
      "cooking_session_deferred",
    ]);
    const operationalOutput = JSON.stringify({
      availableReadOnlyCommands: next.availableReadOnlyCommands,
      nextCommand: next.nextCommand,
      whyNext: next.whyNext,
    }).toLowerCase();
    for (const word of forbiddenOutputWords) {
      expect(operationalOutput).not.toContain(word);
    }
    expect(operationalOutput).toContain("no recipe generated");
  });

  test("auth and household failures fail closed before listing pantry contents", async () => {
    const anonymous = createNextInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createNextInvocation(authenticatedAuth({ household: undefined }), []);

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
