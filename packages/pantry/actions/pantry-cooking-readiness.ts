import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import { pantryCookingHandoffResultFromRows } from "@repo/pantry/actions/pantry-cooking-handoff";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingHandoffResult } from "@repo/pantry/contracts/pantry-cooking-handoff-result";
import type {
  PantryCookingReadinessClass,
  PantryCookingReadinessResult,
} from "@repo/pantry/contracts/pantry-cooking-readiness-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingReadinessActionOptions = CreatePantryCookableSeedActionOptions;

const actionName = "pantry.cooking.readiness" as const;
const sourceActionName = "pantry.cooking.handoff" as const;
const detailRoute = "/pantry/cookable/handoff" as const;

const listNames = (names: readonly string[]) => {
  if (names.length <= 1) {
    return names[0] ?? "";
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }

  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
};

const handoffLabel = (anchorName: string | null, companionNames: readonly string[]) => {
  if (!anchorName) {
    return listNames(companionNames);
  }
  if (companionNames.length === 0) {
    return anchorName;
  }

  return `${anchorName} with ${listNames(companionNames)}`;
};

const classifyReadiness = (handoff: PantryCookingHandoffResult): PantryCookingReadinessClass => {
  if (handoff.resultClass === "empty") {
    return "empty";
  }
  if (handoff.resultClass === "ready" && handoff.safeToUse.length > 0) {
    return "ready_to_cook";
  }
  if (handoff.resultClass === "support_only" && handoff.safeToUse.length > 0) {
    return "support_only_ready";
  }

  return "inspect_first";
};

const readinessSummaryFor = (
  readinessClass: PantryCookingReadinessClass,
  handoff: PantryCookingHandoffResult,
): string => {
  if (readinessClass === "empty") {
    return "No active pantry items. No recipe generated.";
  }

  const anchorName = handoff.packet.anchorName;
  const companionNames = handoff.packet.companionNames;
  const checkFirstNames = handoff.packet.avoidNames;
  const safeLabel = handoffLabel(anchorName, companionNames);
  const checkFirstClause =
    checkFirstNames.length > 0 ? `; check first: ${listNames(checkFirstNames)}` : "";

  if (readinessClass === "ready_to_cook") {
    return `Ready: ${safeLabel}${checkFirstClause}. No recipe generated.`;
  }
  if (readinessClass === "support_only_ready") {
    return `Ready support only: ${safeLabel}; no urgent cook-first item. No recipe generated.`;
  }

  if (checkFirstNames.length > 0) {
    return `Inspect first: ${listNames(checkFirstNames)} need pantry checks before cooking. No recipe generated.`;
  }

  return "Inspect first: no safe pantry handoff is ready right now. No recipe generated.";
};

const toReadinessResult = (handoff: PantryCookingHandoffResult): PantryCookingReadinessResult => {
  const readinessClass = classifyReadiness(handoff);

  return {
    readinessClass,
    handoffResultClass: handoff.resultClass,
    safeCount: handoff.safeToUse.length,
    checkFirstCount: handoff.checkFirst.length,
    anchorName: handoff.packet.anchorName,
    companionNames: handoff.packet.companionNames,
    checkFirstNames: handoff.packet.avoidNames,
    summary: readinessSummaryFor(readinessClass, handoff),
    detailRoute,
    sourceActionName,
    provenance: {
      actionName,
      sourceActionName,
      actorId: handoff.provenance.actorId,
      householdId: handoff.provenance.householdId,
      correlationId: handoff.provenance.correlationId,
    },
  };
};

export const pantryCookingReadinessResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingReadinessResult =>
  toReadinessResult(pantryCookingHandoffResultFromRows(rows, context, input));

export const createPantryCookingReadinessAction = (
  options: CreatePantryCookingReadinessActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingReadinessResult,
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
        const result = pantryCookingReadinessResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.readiness", {
          actionName,
          anchorName: result.anchorName,
          checkFirstCount: result.checkFirstCount,
          companionCount: result.companionNames.length,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          handoffResultClass: result.handoffResultClass,
          householdId: household.householdId,
          readinessClass: result.readinessClass,
          safeCount: result.safeCount,
          sourceActionName,
        });

        return result;
      }),
  });

export const pantryCookingReadiness = createPantryCookingReadinessAction();
