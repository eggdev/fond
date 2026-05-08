import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  createPantryCookingGuideAction,
  pantryCookingGuideResultFromNext,
} from "@repo/pantry/actions/pantry-cooking-guide";
import { pantryCookingNextResultFromRows } from "@repo/pantry/actions/pantry-cooking-next";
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
    name: "pantry.cooking.guide",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cooking-guide.test.ts",
    correlationId: "corr-cooking-guide",
    idempotencyKey: "idem-cooking-guide",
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

const createGuideInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingGuideAction({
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

const nextFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingNextResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-guide",
      householdId: "hh-1",
      now: new Date("2026-05-05T12:00:00.000Z"),
    },
    input,
  );

const forbiddenOutputWords = [
  "shopping",
  "missing ingredient",
  "calorie",
  "nutrition",
  "allergy",
  "dietary guarantee",
  "meal plan",
  "purchase",
  "named recipe",
  "cooking session state",
];

describe("pantry.cooking.guide", () => {
  test("composes exact F19 next fields into stable guide sections for ready-with-inspection", async () => {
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
    const next = nextFromRows(rows, input);
    const guide = await createGuideInvocation(authenticatedAuth(), rows, userActor, input).run();

    expect(guide).toMatchObject({
      statusClass: next.statusClass,
      inspectionClass: next.inspectionClass,
      readinessClass: next.readinessClass,
      safeHandoff: next.safeHandoff,
      inspectionPreview: next.inspectionPreview,
      availableReadOnlyCommands: next.availableReadOnlyCommands,
      nextStepClass: next.nextStepClass,
      nextCommand: next.nextCommand,
      nextRoute: next.nextRoute,
      sourceActionName: "pantry.cooking.next",
      nextRouteSource: "/pantry/cookable/status/next",
      statusRoute: "/pantry/cookable/status",
      explanationRoute: "/pantry/cookable/status/explain",
      provenance: {
        actionName: "pantry.cooking.guide",
        sourceActionName: "pantry.cooking.next",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-guide",
      },
    });
    expect(guide.guideSections.map((section) => section.id)).toEqual([
      "status",
      "safe_handoff",
      "inspection",
      "next_step",
      "available_read_only_details",
      "deferrals",
    ]);
    expect(guide.guideLines).toEqual([
      "Pantry cooking status: ready_with_inspection",
      "Safe handoff: Salmon + Rice",
      "Inspect first: Spinach",
      "Next read-only step: fond pantry cookable ready inspect --limit 3 --include-risky",
      "Available read-only details: fond pantry cookable ready inspect --limit 3 --include-risky; fond pantry cookable handoff --limit 3 --include-risky",
      "No recipe generated; no groceries suggested; no pantry mutation queued.",
    ]);
    expect(guide.deferredBecause).toEqual([...next.deferredBecause, "guide_only_deferred"]);
  });

  test("renders empty and support-only guide cards without recipes groceries or mutations", () => {
    const empty = pantryCookingGuideResultFromNext(nextFromRows([]));
    const supportOnly = pantryCookingGuideResultFromNext(
      nextFromRows(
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

    expect(empty.statusClass).toBe("empty");
    expect(empty.nextStepClass).toBe("no_read_only_step");
    expect(empty.nextCommand).toBeNull();
    expect(empty.nextRoute).toBeNull();
    expect(empty.guideLines).toContain(
      "No active pantry items are available for read-only cooking guidance.",
    );

    expect(supportOnly.readinessClass).toBe("support_only_ready");
    expect(supportOnly.guideLines).toContain(
      "This is pantry support/status, not a recipe recommendation.",
    );
    expect(supportOnly.inspectionPreview).toEqual(["Tahini"]);
    const output = JSON.stringify({
      empty: empty.guideLines,
      supportOnly: supportOnly.guideLines,
    }).toLowerCase();
    for (const word of forbiddenOutputWords) {
      expect(output).not.toContain(word);
    }
    expect(output).toContain("no recipe generated");
    expect(output).toContain("no groceries suggested");
    expect(output).toContain("no pantry mutation queued");
  });

  test("auth and household failures fail closed before listing pantry contents", async () => {
    const anonymous = createGuideInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createGuideInvocation(authenticatedAuth({ household: undefined }), []);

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
