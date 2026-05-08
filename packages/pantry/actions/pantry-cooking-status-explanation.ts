import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import { pantryCookingStatusResultFromRows } from "@repo/pantry/actions/pantry-cooking-status";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type {
  PantryCookingStatusExplanationDecisionFactor,
  PantryCookingStatusExplanationResult,
} from "@repo/pantry/contracts/pantry-cooking-status-explanation-result";
import type { PantryCookingStatusResult } from "@repo/pantry/contracts/pantry-cooking-status-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingStatusExplanationActionOptions =
  CreatePantryCookableSeedActionOptions;

const actionName = "pantry.cooking.status.explain" as const;
const sourceActionName = "pantry.cooking.status" as const;
const statusRoute = "/pantry/cookable/status" as const;

const listNames = (names: readonly string[]) => {
  if (names.length <= 1) {
    return names[0] ?? "";
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }

  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
};

const handoffSentenceLabel = (anchorName: string | null, companionNames: readonly string[]) => {
  if (!anchorName) {
    return listNames(companionNames);
  }
  if (companionNames.length === 0) {
    return anchorName;
  }

  return `${anchorName} with ${listNames(companionNames)}`;
};

const handoffPlusLabel = (status: PantryCookingStatusResult) =>
  [status.safeHandoff.anchorName, ...status.safeHandoff.companionNames]
    .filter((name): name is string => Boolean(name))
    .join(" + ");

const commandLine = (command: string) => `Next read-only detail: ${command}.`;

const decisionFactorsFor = (
  status: PantryCookingStatusResult,
): readonly PantryCookingStatusExplanationDecisionFactor[] => {
  const factors: PantryCookingStatusExplanationDecisionFactor[] = [];

  if (status.statusClass === "empty") {
    factors.push("empty_pantry");
  } else if (status.statusClass === "blocked_by_inspection") {
    factors.push("inspection_required");
  } else {
    if (status.safeHandoff.anchorName || status.safeHandoff.companionNames.length > 0) {
      factors.push("safe_handoff_available");
    }
    if (status.statusClass === "ready_with_inspection") {
      factors.push("inspection_recommended");
    }
  }

  if (status.readinessClass === "support_only_ready") {
    factors.push("support_only_status");
  }

  factors.push("recipe_generation_deferred");
  return factors;
};

const whyLinesFor = (status: PantryCookingStatusResult): readonly string[] => {
  const lines: string[] = [];
  const safeLabel = handoffPlusLabel(status);
  const inspectionLabel = listNames(status.inspectionPreview);

  if (status.statusClass === "ready") {
    if (safeLabel) {
      lines.push(`Safe handoff exists: ${safeLabel}.`);
    }
    lines.push("F16 found no pantry inspection requirement.");
  } else if (status.statusClass === "ready_with_inspection") {
    if (safeLabel) {
      lines.push(`Safe handoff exists: ${safeLabel}.`);
    }
    lines.push(`Inspection recommended before using: ${inspectionLabel}.`);
  } else if (status.statusClass === "blocked_by_inspection") {
    lines.push(
      `Pantry inspection is required before cooking because no safe handoff is available: ${inspectionLabel}.`,
    );
  } else {
    lines.push("No active pantry items are available for the status card.");
  }

  if (status.readinessClass === "support_only_ready") {
    lines.push("This is pantry support/status, not a recipe recommendation.");
  }

  for (const command of status.nextReadOnlyCommands) {
    lines.push(commandLine(command));
  }
  lines.push("No recipe generated.");

  return lines;
};

const summaryFor = (status: PantryCookingStatusResult) => {
  const safeLabel = handoffSentenceLabel(
    status.safeHandoff.anchorName,
    status.safeHandoff.companionNames,
  );
  const inspectionLabel = listNames(status.inspectionPreview);

  if (status.statusClass === "ready") {
    return `Ready because ${safeLabel} is safe and no pantry inspection is needed. No recipe generated.`;
  }
  if (status.statusClass === "ready_with_inspection") {
    return `Ready with inspection because ${safeLabel} is safe, but ${inspectionLabel} needs pantry inspection first. No recipe generated.`;
  }
  if (status.statusClass === "blocked_by_inspection") {
    return `Blocked by inspection because ${inspectionLabel} needs pantry inspection before cooking. No recipe generated.`;
  }

  return "Empty because no active pantry items are available for the status card. No recipe generated.";
};

export const pantryCookingStatusExplanationResultFromStatus = (
  status: PantryCookingStatusResult,
): PantryCookingStatusExplanationResult => ({
  statusClass: status.statusClass,
  inspectionClass: status.inspectionClass,
  readinessClass: status.readinessClass,
  handoffResultClass: status.handoffResultClass,
  safeHandoff: status.safeHandoff,
  inspectionPreview: status.inspectionPreview,
  nextReadOnlyCommands: status.nextReadOnlyCommands,
  whyLines: whyLinesFor(status),
  decisionFactors: decisionFactorsFor(status),
  summary: summaryFor(status),
  statusRoute,
  sourceActionName,
  provenance: {
    actionName,
    sourceActionName,
    actorId: status.provenance.actorId,
    householdId: status.provenance.householdId,
    correlationId: status.provenance.correlationId,
  },
});

export const pantryCookingStatusExplanationResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingStatusExplanationResult =>
  pantryCookingStatusExplanationResultFromStatus(
    pantryCookingStatusResultFromRows(rows, context, input),
  );

export const createPantryCookingStatusExplanationAction = (
  options: CreatePantryCookingStatusExplanationActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingStatusExplanationResult,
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
        const result = pantryCookingStatusExplanationResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.status.explain", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          inspectionClass: result.inspectionClass,
          readinessClass: result.readinessClass,
          sourceActionName,
          statusClass: result.statusClass,
        });

        return result;
      }),
  });

export const pantryCookingStatusExplanation = createPantryCookingStatusExplanationAction();
