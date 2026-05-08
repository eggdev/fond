import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  createPantryCookingEntryAction,
  pantryCookingEntryResultFromGuide,
} from "@repo/pantry/actions/pantry-cooking-entry";
import { pantryCookingGuideResultFromRows } from "@repo/pantry/actions/pantry-cooking-guide";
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
    name: "pantry.cooking.entry",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-cooking-entry.test.ts",
    correlationId: "corr-cooking-entry",
    idempotencyKey: "idem-cooking-entry",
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

const createEntryInvocation = (
  auth: AuthContext,
  rows: readonly PantryItemPersistenceRow[],
  actor: Actor = userActor,
  input: PantryCookableSeedInput = {},
) => {
  const listedHouseholds: string[] = [];
  const action = createPantryCookingEntryAction({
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

const guideFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  input: PantryCookableSeedInput = {},
) =>
  pantryCookingGuideResultFromRows(
    rows,
    {
      actorId: "user-1",
      correlationId: "corr-cooking-entry",
      householdId: "hh-1",
      now: new Date("2026-05-05T12:00:00.000Z"),
    },
    input,
  );

const copiedGuideFields = [
  "statusClass",
  "inspectionClass",
  "readinessClass",
  "safeHandoff",
  "inspectionPreview",
  "availableReadOnlyCommands",
  "nextStepClass",
] as const;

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

describe("pantry.cooking.entry", () => {
  test("composes exact F20 guide fields into a ready entry card", async () => {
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
        id: "carrots",
        name: "Carrots",
        normalizedName: "carrots",
        category: "produce.root",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
    ];
    const input = { limit: 3 };
    const guide = guideFromRows(rows, input);
    const entry = await createEntryInvocation(authenticatedAuth(), rows, userActor, input).run();

    for (const field of copiedGuideFields) {
      expect(entry[field]).toEqual(guide[field]);
    }
    expect(entry).toMatchObject({
      entryState: "ready",
      headline: "Pantry entry: ready read-only handoff available.",
      primaryCommand: guide.nextCommand,
      primaryRoute: guide.nextRoute,
      guideCommand: "fond pantry cookable status guide --limit 3",
      guideRoute: "/pantry/cookable/status/guide",
      sourceActionName: "pantry.cooking.guide",
      provenance: {
        actionName: "pantry.cooking.entry",
        sourceActionName: "pantry.cooking.guide",
        actorId: "user-1",
        householdId: "hh-1",
        correlationId: "corr-cooking-entry",
      },
    });
    expect(entry.entryLines).toEqual([
      "Pantry entry: ready read-only handoff available.",
      "Safe handoff: Salmon + Carrots + Rice",
      "Primary read-only command: fond pantry cookable handoff --limit 3",
      "Guide: fond pantry cookable status guide --limit 3",
      "No recipe generated; no groceries suggested; no pantry mutation queued.",
    ]);
    expect(entry.deferredBecause).toEqual([...guide.deferredBecause, "entry_only_deferred"]);
  });

  test("does not headline a ready handoff when a ready guide has no open handoff next step", () => {
    const guide = guideFromRows([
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
        id: "carrots",
        name: "Carrots",
        normalizedName: "carrots",
        category: "produce.root",
        estimatedExpirationAt: new Date("2026-05-20T00:00:00.000Z"),
      }),
    ]);
    const nonHandoffGuide = {
      ...guide,
      nextStepClass: "explain_status" as const,
      nextCommand: "fond pantry cookable status explain",
      nextRoute: "/pantry/cookable/status/explain",
    };
    const entry = pantryCookingEntryResultFromGuide(nonHandoffGuide, {});

    expect(nonHandoffGuide.statusClass).toBe("ready");
    expect(entry.nextStepClass).toBe("explain_status");
    expect(entry.entryState).toBe("support_only");
    expect(entry.headline).toBe(
      "Pantry entry: safe pantry support is visible; no recipe recommendation.",
    );
    expect(entry.entryLines).not.toContain("Pantry entry: ready read-only handoff available.");
    expect(entry.primaryCommand).toBe("fond pantry cookable status explain");
    expect(entry.primaryRoute).toBe("/pantry/cookable/status/explain");
  });

  test("keeps ready-with-inspection entry inspect-first and preserves risky options", () => {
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
    const guide = guideFromRows(rows, input);
    const entry = pantryCookingEntryResultFromGuide(guide, input);

    expect(entry.entryState).toBe("inspect_first");
    expect(entry.primaryCommand).toBe(guide.nextCommand);
    expect(entry.primaryCommand).toBe(
      "fond pantry cookable ready inspect --limit 3 --include-risky",
    );
    expect(entry.guideCommand).toBe("fond pantry cookable status guide --limit 3 --include-risky");
    expect(entry.entryLines).toContain("Inspect first: Spinach");
    expect(entry.entryLines).toContain(
      "Primary read-only command: fond pantry cookable ready inspect --limit 3 --include-risky",
    );
  });

  test("maps support-only and empty entries without recipe grocery mutation or health language", () => {
    const supportOnlyGuide = guideFromRows(
      [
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
      { limit: 1 },
    );
    const empty = pantryCookingEntryResultFromGuide(guideFromRows([]), {});
    const supportOnly = pantryCookingEntryResultFromGuide(supportOnlyGuide, { limit: 1 });

    expect(supportOnly.entryState).toBe("support_only");
    expect(supportOnly.headline).toBe(
      "Pantry entry: safe pantry support is visible; no recipe recommendation.",
    );
    expect(supportOnly.entryLines).toContain("Guide: fond pantry cookable status guide --limit 1");
    expect(empty.entryState).toBe("empty");
    expect(empty.primaryCommand).toBeNull();
    expect(empty.primaryRoute).toBeNull();
    expect(empty.entryLines).toContain(
      "Pantry entry: no active pantry items available for cooking guidance.",
    );

    const output = JSON.stringify({
      empty: empty.entryLines,
      supportOnly: supportOnly.entryLines,
    }).toLowerCase();
    for (const word of forbiddenOutputWords) {
      expect(output).not.toContain(word);
    }
    expect(output).toContain("no recipe generated");
    expect(output).toContain("no groceries suggested");
    expect(output).toContain("no pantry mutation queued");
  });

  test("auth and household failures fail closed before listing pantry contents", async () => {
    const anonymous = createEntryInvocation(authenticatedAuth({ authenticated: false }), [], {
      id: "anonymous",
      kind: "anonymous",
    });
    const missingHousehold = createEntryInvocation(authenticatedAuth({ household: undefined }), []);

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
