import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  createPantryCookingStatusExplanationAction,
  pantryCookingStatusExplanationResultFromStatus,
} from "@repo/pantry/actions/pantry-cooking-status-explanation";
import { pantryCookingStatusResultFromRows } from "@repo/pantry/actions/pantry-cooking-status";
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
    name: "pantry.cooking.status.explain",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cooking-status-explanation.test.ts",
    correlationId: "corr-cooking-status-explain",
    idempotencyKey: "idem-cooking-status-explain",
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

const createExplanationInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingStatusExplanationAction({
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

const statusFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingStatusResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-status-explain",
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

describe("pantry.cooking.status.explain", () => {
  test("composes exact F17 status fields and explains ready-with-inspection read-only next steps", async () => {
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
    const status = statusFromRows(rows, input);
    const explanation = await createExplanationInvocation(
      authenticatedAuth(),
      rows,
      userActor,
      input,
    ).run();

    expect(explanation).toMatchObject({
      statusClass: status.statusClass,
      inspectionClass: status.inspectionClass,
      readinessClass: status.readinessClass,
      handoffResultClass: status.handoffResultClass,
      safeHandoff: status.safeHandoff,
      inspectionPreview: status.inspectionPreview,
      nextReadOnlyCommands: status.nextReadOnlyCommands,
      statusRoute: "/pantry/cookable/status",
      sourceActionName: "pantry.cooking.status",
      provenance: {
        actionName: "pantry.cooking.status.explain",
        sourceActionName: "pantry.cooking.status",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-status-explain",
      },
    });
    expect(explanation.statusClass).toBe("ready_with_inspection");
    expect(explanation.decisionFactors).toEqual([
      "safe_handoff_available",
      "inspection_recommended",
      "recipe_generation_deferred",
    ]);
    expect(explanation.whyLines).toContain("Safe handoff exists: Salmon + Rice.");
    expect(explanation.whyLines).toContain("Inspection recommended before using: Spinach.");
    expect(explanation.whyLines).toContain(
      "Next read-only detail: fond pantry cookable ready inspect --limit 3 --include-risky.",
    );
    expect(explanation.summary).toBe(
      "Ready with inspection because Salmon with Rice is safe, but Spinach needs pantry inspection first. No recipe generated.",
    );
  });

  test("explains ready, blocked, support-only, and empty classes without recipe grocery mutation or health scope", async () => {
    const ready = pantryCookingStatusExplanationResultFromStatus(
      statusFromRows([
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
      ]),
    );
    const blocked = pantryCookingStatusExplanationResultFromStatus(
      statusFromRows([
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
    const support = pantryCookingStatusExplanationResultFromStatus(
      statusFromRows(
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
    const empty = pantryCookingStatusExplanationResultFromStatus(statusFromRows([]));

    expect(ready.decisionFactors).toEqual(["safe_handoff_available", "recipe_generation_deferred"]);
    expect(ready.whyLines).toContain("F16 found no pantry inspection requirement.");
    expect(blocked.safeHandoff.anchorName).toBeNull();
    expect(blocked.decisionFactors).toEqual(["inspection_required", "recipe_generation_deferred"]);
    expect(blocked.whyLines.join(" ")).toContain("inspection is required before cooking");
    expect(support.decisionFactors).toContain("support_only_status");
    expect(support.whyLines.join(" ").toLowerCase()).toContain(
      "pantry support/status, not a recipe recommendation",
    );
    expect(empty.decisionFactors).toEqual(["empty_pantry", "recipe_generation_deferred"]);
    expect(empty.nextReadOnlyCommands.join(" ").toLowerCase()).not.toContain("shopping");

    for (const result of [ready, blocked, support, empty]) {
      const output = JSON.stringify(result).toLowerCase();
      for (const word of forbiddenOutputWords) {
        expect(output).not.toContain(word);
      }
      expect(output).toContain("no recipe generated");
    }
  });

  test("auth and household failures fail closed before listing pantry contents", async () => {
    const anonymous = createExplanationInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createExplanationInvocation(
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
