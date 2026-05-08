import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import {
  pantryCookingInspectionResultFromRows,
  type CreatePantryCookingInspectionActionOptions,
} from "@repo/pantry/actions/pantry-cooking-inspection";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingInspectionResult } from "@repo/pantry/contracts/pantry-cooking-inspection-result";
import type {
  PantryCookingStatusClass,
  PantryCookingStatusResult,
} from "@repo/pantry/contracts/pantry-cooking-status-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingStatusActionOptions = CreatePantryCookingInspectionActionOptions;

const actionName = "pantry.cooking.status" as const;
const sourceActionName = "pantry.cooking.inspection" as const;
const readinessRoute = "/pantry/cookable/readiness" as const;
const inspectionRoute = "/pantry/cookable/readiness/inspection" as const;
const handoffRoute = "/pantry/cookable/handoff" as const;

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

const safeNames = (inspection: PantryCookingInspectionResult) =>
  [inspection.safeHandoff.anchorName, ...inspection.safeHandoff.companionNames].filter(
    (name): name is string => Boolean(name),
  );

const commandWithOptions = (base: string, input: PantryCookableSeedInput) => {
  const parts = [base];
  if (input.limit !== undefined) {
    parts.push("--limit", String(input.limit));
  }
  if (input.includeRisky === true) {
    parts.push("--include-risky");
  }
  return parts.join(" ");
};

const classifyStatus = (inspection: PantryCookingInspectionResult): PantryCookingStatusClass => {
  if (inspection.inspectionClass === "empty") {
    return "empty";
  }
  if (inspection.inspectionClass === "inspection_required") {
    return "blocked_by_inspection";
  }
  if (inspection.inspectionClass === "inspection_recommended" && inspection.safeCount > 0) {
    return "ready_with_inspection";
  }

  return "ready";
};

const nextRoutesFor = (statusClass: PantryCookingStatusClass): readonly string[] => {
  if (statusClass === "ready") {
    return [handoffRoute, readinessRoute];
  }
  if (statusClass === "ready_with_inspection") {
    return [inspectionRoute, handoffRoute];
  }
  if (statusClass === "blocked_by_inspection") {
    return [inspectionRoute];
  }

  return [readinessRoute];
};

const nextCommandsFor = (
  statusClass: PantryCookingStatusClass,
  input: PantryCookableSeedInput,
): readonly string[] => {
  const readiness = commandWithOptions("fond pantry cookable ready", input);
  const inspection = commandWithOptions("fond pantry cookable ready inspect", input);
  const handoff = commandWithOptions("fond pantry cookable handoff", input);

  if (statusClass === "ready") {
    return [handoff, readiness];
  }
  if (statusClass === "ready_with_inspection") {
    return [inspection, handoff];
  }
  if (statusClass === "blocked_by_inspection") {
    return [inspection];
  }

  return [readiness];
};

const summaryFor = (
  statusClass: PantryCookingStatusClass,
  inspection: PantryCookingInspectionResult,
  inspectionPreview: readonly string[],
) => {
  const safeLabel = handoffLabel(
    inspection.safeHandoff.anchorName,
    inspection.safeHandoff.companionNames,
  );
  const inspectionLabel = listNames(inspectionPreview);

  if (statusClass === "ready") {
    return `Ready: ${safeLabel} is available. No recipe generated.`;
  }
  if (statusClass === "ready_with_inspection") {
    const prefix =
      inspection.readinessClass === "support_only_ready"
        ? `Ready with inspection: pantry support/status has ${safeLabel}, but inspect ${inspectionLabel} first.`
        : `Ready with inspection: ${safeLabel} is available, but inspect ${inspectionLabel} first.`;
    return `${prefix} No recipe generated.`;
  }
  if (statusClass === "blocked_by_inspection") {
    return `Blocked by inspection: inspect ${inspectionLabel} before cooking. No recipe generated.`;
  }

  return "Empty: no active pantry items are available for cooking status. No recipe generated.";
};

const statusLabel = (statusClass: PantryCookingStatusClass) => statusClass.replace(/_/g, " ");

const statusLinesFor = (
  statusClass: PantryCookingStatusClass,
  inspection: PantryCookingInspectionResult,
  inspectionPreview: readonly string[],
  commands: readonly string[],
): readonly string[] => {
  const lines: string[] = [`Status: ${statusLabel(statusClass)}`];
  const names = safeNames(inspection);
  if (names.length > 0) {
    lines.push(`Safe handoff: ${names.join(" + ")}`);
  }
  if (inspectionPreview.length > 0) {
    lines.push(`Inspect first: ${inspectionPreview.join(", ")}`);
  }
  for (const command of commands) {
    lines.push(`Next read-only detail: ${command}`);
  }
  lines.push("No recipe generated.");
  return lines;
};

export const pantryCookingStatusResultFromInspection = (
  inspection: PantryCookingInspectionResult,
  input: PantryCookableSeedInput = {},
): PantryCookingStatusResult => {
  const statusClass = classifyStatus(inspection);
  const inspectionPreview = inspection.inspectionItems.map((item) => item.name);
  const nextReadOnlyCommands = nextCommandsFor(statusClass, input);

  return {
    statusClass,
    inspectionClass: inspection.inspectionClass,
    readinessClass: inspection.readinessClass,
    handoffResultClass: inspection.handoffResultClass,
    safeCount: inspection.safeCount,
    inspectionCount: inspection.checkFirstCount,
    safeHandoff: inspection.safeHandoff,
    inspectionPreview,
    statusLines: statusLinesFor(statusClass, inspection, inspectionPreview, nextReadOnlyCommands),
    nextReadOnlyRoutes: nextRoutesFor(statusClass),
    nextReadOnlyCommands,
    summary: summaryFor(statusClass, inspection, inspectionPreview),
    sourceActionName,
    provenance: {
      actionName,
      sourceActionName,
      actorId: inspection.provenance.actorId,
      householdId: inspection.provenance.householdId,
      correlationId: inspection.provenance.correlationId,
    },
  };
};

export const pantryCookingStatusResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingStatusResult =>
  pantryCookingStatusResultFromInspection(
    pantryCookingInspectionResultFromRows(rows, context, input),
    input,
  );

export const createPantryCookingStatusAction = (
  options: CreatePantryCookableSeedActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingStatusResult,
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
        const result = pantryCookingStatusResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.status", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          handoffResultClass: result.handoffResultClass,
          householdId: household.householdId,
          inspectionClass: result.inspectionClass,
          inspectionCount: result.inspectionCount,
          readinessClass: result.readinessClass,
          safeCount: result.safeCount,
          sourceActionName,
          statusClass: result.statusClass,
        });

        return result;
      }),
  });

export const pantryCookingStatus = createPantryCookingStatusAction();
