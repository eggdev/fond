import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  pantryCookableSeedResultFromRows,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookableSeedResult } from "@repo/pantry/contracts/pantry-cookable-seed-result";
import type {
  PantryCookableCandidate,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";
import type {
  PantrySeedExplainAnchorReasonCode,
  PantrySeedExplainReason,
  PantrySeedExplainResult,
} from "@repo/pantry/contracts/pantry-seed-explain-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantrySeedExplainActionOptions = CreatePantryCookableSeedActionOptions;

const actionName = "pantry.seed.explain" as const;
const seedActionName = "pantry.cookable.seed" as const;

const reasonLabel = (reason: string) => reason.replace(/_/g, "-");
const listReasonLabels = (reasons: readonly string[]) => reasons.map(reasonLabel).join(", ");

const anchorReasonsFor = (
  resultClass: PantryCookableSeedResult["resultClass"],
): readonly PantrySeedExplainAnchorReasonCode[] =>
  resultClass === "support_only" ? ["fresh", "no_urgent_cook_first"] : ["use_soon"];

const anchorExplanationFor = (
  resultClass: PantryCookableSeedResult["resultClass"],
  anchor: PantryCookableCandidate,
): string => {
  if (resultClass === "support_only") {
    return `${anchor.name} is the anchor because there is no urgent cook-first item and it is fresh safe support.`;
  }

  return `${anchor.name} is the anchor because it is safe and use-soon.`;
};

const companionReasonsFor = (
  companions: readonly PantryCookableCandidate[],
  anchor: PantryCookableCandidate | null,
): readonly PantrySeedExplainReason[] =>
  companions.map((item) => {
    const reasons: readonly PantrySeedExplainAnchorReasonCode[] =
      item.freshnessStatus === "use_soon" ? ["use_soon"] : ["fresh"];
    const explanation = anchor
      ? `${item.name} is ${listReasonLabels(reasons)} safe support that ranked after ${anchor.name}.`
      : `${item.name} is ${listReasonLabels(reasons)} safe support.`;

    return {
      itemId: item.id,
      item,
      reasons,
      explanation,
    };
  });

const excludedReasonsFor = (
  checkFirst: readonly PantryCookableRiskyCandidate[],
): readonly PantrySeedExplainReason<PantryCookableRiskyCandidate>[] =>
  checkFirst.map((item) => ({
    itemId: item.id,
    item,
    reasons: item.reasons,
    explanation: `${item.name} is excluded from the seed because it needs check-first inspection: ${listReasonLabels(item.reasons)}.`,
  }));

const selectionRulesFor = (input: PantryCookableSeedInput): readonly string[] => [
  "safe use-soon items are considered before fresh support",
  "risky items stay check-first and are excluded from seed ingredients",
  "deterministic pantry cooking priority orders anchor and companions",
  input.limit !== undefined
    ? "limit applies to anchor plus companions only; excluded warnings remain separate"
    : "default limit applies to anchor plus companions only; excluded warnings remain separate",
];

const explanationFor = (
  result: PantryCookableSeedResult,
  anchorReason: PantrySeedExplainReason | null,
): string => {
  if (result.resultClass === "empty") {
    return "No active pantry items to explain.";
  }
  if (result.resultClass === "no_safe_candidates") {
    return "No safe pantry seed right now. Check excluded pantry items before cooking.";
  }
  if (anchorReason) {
    return `Seed rationale: ${anchorReason.explanation}`;
  }

  return "No pantry seed rationale is available.";
};

const toExplainResult = (
  seed: PantryCookableSeedResult,
  input: PantryCookableSeedInput,
): PantrySeedExplainResult => {
  const anchorReason = seed.anchor
    ? {
        itemId: seed.anchor.id,
        item: seed.anchor,
        reasons: anchorReasonsFor(seed.resultClass),
        explanation: anchorExplanationFor(seed.resultClass, seed.anchor),
      }
    : null;

  return {
    resultClass: seed.resultClass,
    anchor: seed.anchor,
    companions: seed.companions,
    checkFirst: seed.checkFirst,
    anchorReason,
    companionReasons: companionReasonsFor(seed.companions, seed.anchor),
    excludedReasons: excludedReasonsFor(seed.checkFirst),
    selectionRules: selectionRulesFor(input),
    explanation: explanationFor(seed, anchorReason),
    provenance: {
      actionName,
      seedActionName,
      actorId: seed.provenance.actorId,
      householdId: seed.provenance.householdId,
      correlationId: seed.provenance.correlationId,
    },
  };
};

export const pantrySeedExplainResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantrySeedExplainResult =>
  toExplainResult(pantryCookableSeedResultFromRows(rows, context, input), input);

export const createPantrySeedExplainAction = (options: CreatePantrySeedExplainActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantrySeedExplainResult,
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
        const result = pantrySeedExplainResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.seed.explain", {
          actionName,
          anchorId: result.anchor?.id ?? null,
          checkFirstCount: result.checkFirst.length,
          companionCount: result.companions.length,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          resultClass: result.resultClass,
          seedActionName,
        });

        return result;
      }),
  });

export const pantrySeedExplain = createPantrySeedExplainAction();
