import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import { pantrySeedExplainResultFromRows } from "@repo/pantry/actions/pantry-seed-explain";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingHandoffResult } from "@repo/pantry/contracts/pantry-cooking-handoff-result";
import type { PantrySeedExplainResult } from "@repo/pantry/contracts/pantry-seed-explain-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingHandoffActionOptions = CreatePantryCookableSeedActionOptions;

const actionName = "pantry.cooking.handoff" as const;
const sourceActionName = "pantry.seed.explain" as const;
const seedActionName = "pantry.cookable.seed" as const;

const listNames = (names: readonly string[]) => names.join(", ");

const safeToUseFor = (explanation: PantrySeedExplainResult) =>
  explanation.anchor ? [explanation.anchor, ...explanation.companions] : [];

const reasonSummaryFor = (explanation: PantrySeedExplainResult): string => {
  if (explanation.resultClass === "empty") {
    return "No active pantry items to hand off.";
  }
  if (explanation.resultClass === "no_safe_candidates") {
    return "No safe pantry candidates right now; inspect check-first items before cooking.";
  }
  if (explanation.resultClass === "support_only") {
    return "This handoff is built from fresh support only, not a recipe recommendation.";
  }

  return explanation.anchorReason?.explanation ?? explanation.explanation;
};

const handoffFor = (explanation: PantrySeedExplainResult): string => {
  if (explanation.resultClass === "empty") {
    return "No active pantry items to hand off. No recipe generated.";
  }
  if (explanation.resultClass === "no_safe_candidates") {
    return "No safe pantry candidates right now. Check first before cooking. No recipe generated.";
  }

  const anchorName = explanation.anchor?.name ?? "the safe pantry anchor";
  const companionNames = explanation.companions.map((item) => item.name);
  const checkFirstNames = explanation.checkFirst.map((item) => item.name);
  const companionClause =
    companionNames.length > 0 ? `; safe companions: ${listNames(companionNames)}` : "";
  const checkFirstClause =
    checkFirstNames.length > 0 ? `. Check first: ${listNames(checkFirstNames)}` : "";
  const prefix =
    explanation.resultClass === "support_only"
      ? `Cooking handoff: No urgent cook-first item. Start from ${anchorName}`
      : `Cooking handoff: Start from ${anchorName}`;

  return `${prefix}${companionClause}${checkFirstClause}. No recipe generated.`;
};

const toHandoffResult = (explanation: PantrySeedExplainResult): PantryCookingHandoffResult => {
  const safeToUse = safeToUseFor(explanation);
  const avoidNames = explanation.checkFirst.map((item) => item.name);

  return {
    resultClass: explanation.resultClass,
    seed: {
      anchor: explanation.anchor,
      companions: explanation.companions,
      checkFirst: explanation.checkFirst,
    },
    rationale: {
      anchorReason: explanation.anchorReason,
      companionReasons: explanation.companionReasons,
      excludedReasons: explanation.excludedReasons,
      selectionRules: explanation.selectionRules,
      explanation: explanation.explanation,
    },
    safeToUse,
    checkFirst: explanation.checkFirst,
    handoff: handoffFor(explanation),
    packet: {
      anchorName: explanation.anchor?.name ?? null,
      companionNames: explanation.companions.map((item) => item.name),
      avoidNames,
      reasonSummary: reasonSummaryFor(explanation),
      sourceActionName,
      noRecipeGenerated: true,
    },
    provenance: {
      actionName,
      sourceActionName,
      seedActionName,
      actorId: explanation.provenance.actorId,
      householdId: explanation.provenance.householdId,
      correlationId: explanation.provenance.correlationId,
    },
  };
};

export const pantryCookingHandoffResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingHandoffResult =>
  toHandoffResult(pantrySeedExplainResultFromRows(rows, context, input));

export const createPantryCookingHandoffAction = (
  options: CreatePantryCookingHandoffActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingHandoffResult,
    handler: (input) =>
      Effect.gen(function* () {
        const startedAt = performance.now();
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        const now = context.clock.now();
        const rows = yield* listContentsForPantryCookableSeedHousehold(options, {
          householdId: household.householdId,
        });
        const result = pantryCookingHandoffResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.handoff", {
          actionName,
          anchorId: result.seed.anchor?.id ?? null,
          checkFirstCount: result.checkFirst.length,
          companionCount: result.seed.companions.length,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          resultClass: result.resultClass,
          sourceActionName,
          seedActionName,
        });

        return result;
      }),
  });

export const pantryCookingHandoff = createPantryCookingHandoffAction();
