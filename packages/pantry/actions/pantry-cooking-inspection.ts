import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import {
  pantryCookingReadinessResultFromRows,
  type CreatePantryCookingReadinessActionOptions,
} from "@repo/pantry/actions/pantry-cooking-readiness";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type {
  PantryCookingInspectionClass,
  PantryCookingInspectionItem,
  PantryCookingInspectionResult,
} from "@repo/pantry/contracts/pantry-cooking-inspection-result";
import type { PantryCookingReadinessResult } from "@repo/pantry/contracts/pantry-cooking-readiness-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingInspectionActionOptions = CreatePantryCookingReadinessActionOptions;

const actionName = "pantry.cooking.inspection" as const;
const sourceActionName = "pantry.cooking.readiness" as const;
const readinessRoute = "/pantry/cookable/readiness" as const;
const detailRoute = "/pantry/cookable/handoff" as const;
const itemInstruction = "Inspect pantry evidence before cooking with this item." as const;
const checklistInstruction = "inspect pantry evidence before cooking with this item" as const;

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

const classifyInspection = (
  readiness: PantryCookingReadinessResult,
): PantryCookingInspectionClass => {
  if (readiness.readinessClass === "empty") {
    return "empty";
  }
  if (readiness.readinessClass === "inspect_first" && readiness.checkFirstCount > 0) {
    return "inspection_required";
  }
  if (readiness.safeCount === 0) {
    return "inspection_required";
  }
  if (readiness.checkFirstCount > 0) {
    return "inspection_recommended";
  }

  return "no_inspection_needed";
};

const inspectionItemsFrom = (names: readonly string[]): readonly PantryCookingInspectionItem[] =>
  names.map((name, index) => ({
    name,
    position: index + 1,
    instruction: itemInstruction,
  }));

const checklistFrom = (items: readonly PantryCookingInspectionItem[]): readonly string[] =>
  items.map((item) => `${item.position}. ${item.name} — ${checklistInstruction}`);

const inspectionSummaryFor = (
  inspectionClass: PantryCookingInspectionClass,
  readiness: PantryCookingReadinessResult,
): string => {
  if (inspectionClass === "empty") {
    return "No active pantry items to inspect. No recipe generated.";
  }

  const safeLabel = handoffLabel(readiness.anchorName, readiness.companionNames);

  if (inspectionClass === "no_inspection_needed") {
    return `No pantry inspection needed before cooking: ${safeLabel}. No recipe generated.`;
  }

  const itemNoun = readiness.checkFirstCount === 1 ? "item" : "items";
  const inspectionClause = `Inspect ${readiness.checkFirstCount} pantry ${itemNoun} before cooking: ${listNames(
    readiness.checkFirstNames,
  )}.`;
  const handoffClause = safeLabel
    ? ` Safe handoff still available: ${safeLabel}.`
    : " No safe handoff is ready.";

  return `${inspectionClause}${handoffClause} No recipe generated.`;
};

export const pantryCookingInspectionResultFromReadiness = (
  readiness: PantryCookingReadinessResult,
): PantryCookingInspectionResult => {
  const inspectionClass = classifyInspection(readiness);
  const inspectionItems = inspectionItemsFrom(readiness.checkFirstNames);

  return {
    inspectionClass,
    readinessClass: readiness.readinessClass,
    handoffResultClass: readiness.handoffResultClass,
    safeCount: readiness.safeCount,
    checkFirstCount: readiness.checkFirstCount,
    safeHandoff: {
      anchorName: readiness.anchorName,
      companionNames: readiness.companionNames,
    },
    inspectionItems,
    checklist: checklistFrom(inspectionItems),
    summary: inspectionSummaryFor(inspectionClass, readiness),
    readinessRoute,
    detailRoute,
    sourceActionName,
    provenance: {
      actionName,
      sourceActionName,
      actorId: readiness.provenance.actorId,
      householdId: readiness.provenance.householdId,
      correlationId: readiness.provenance.correlationId,
    },
  };
};

export const pantryCookingInspectionResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingInspectionResult =>
  pantryCookingInspectionResultFromReadiness(
    pantryCookingReadinessResultFromRows(rows, context, input),
  );

export const createPantryCookingInspectionAction = (
  options: CreatePantryCookableSeedActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingInspectionResult,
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
        const result = pantryCookingInspectionResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.inspection", {
          actionName,
          checkFirstCount: result.checkFirstCount,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          handoffResultClass: result.handoffResultClass,
          householdId: household.householdId,
          inspectionClass: result.inspectionClass,
          inspectionItemCount: result.inspectionItems.length,
          readinessClass: result.readinessClass,
          safeCount: result.safeCount,
          sourceActionName,
        });

        return result;
      }),
  });

export const pantryCookingInspection = createPantryCookingInspectionAction();
