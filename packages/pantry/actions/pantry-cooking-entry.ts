import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import {
  pantryCookingGuideResultFromRows,
  type CreatePantryCookingGuideActionOptions,
} from "@repo/pantry/actions/pantry-cooking-guide";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type {
  PantryCookingEntryResult,
  PantryCookingEntryState,
} from "@repo/pantry/contracts/pantry-cooking-entry-result";
import type { PantryCookingGuideResult } from "@repo/pantry/contracts/pantry-cooking-guide-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingEntryActionOptions = CreatePantryCookingGuideActionOptions &
  CreatePantryCookableSeedActionOptions;

const actionName = "pantry.cooking.entry" as const;
const sourceActionName = "pantry.cooking.guide" as const;
const guideRoute = "/pantry/cookable/status/guide" as const;
const disclaimerLine = "No recipe generated; no groceries suggested; no pantry mutation queued.";

const optionParts = (input: PantryCookableSeedInput): string[] => [
  ...(input.limit !== undefined ? ["--limit", String(input.limit)] : []),
  ...(input.includeRisky === true ? ["--include-risky"] : []),
];

const commandWithOptions = (base: string, input: PantryCookableSeedInput) =>
  [base, ...optionParts(input)].join(" ");

const safeHandoffLine = (safeHandoff: PantryCookingGuideResult["safeHandoff"]): string | null => {
  const names = [safeHandoff.anchorName, ...safeHandoff.companionNames].filter(
    (name): name is string => Boolean(name),
  );

  return names.length > 0 ? `Safe handoff: ${names.join(" + ")}` : null;
};

const entryStateFromGuide = (guide: PantryCookingGuideResult): PantryCookingEntryState => {
  if (guide.nextStepClass === "no_read_only_step" || guide.statusClass === "empty") {
    return "empty";
  }
  if (
    guide.statusClass === "ready_with_inspection" ||
    guide.statusClass === "blocked_by_inspection" ||
    guide.nextStepClass === "inspect_first"
  ) {
    return "inspect_first";
  }
  if (guide.readinessClass === "support_only_ready") {
    return "support_only";
  }
  if (guide.statusClass === "ready" && guide.nextStepClass === "open_handoff") {
    return "ready";
  }

  return "support_only";
};

const headlineFromEntryState = (entryState: PantryCookingEntryState): string => {
  if (entryState === "ready") {
    return "Pantry entry: ready read-only handoff available.";
  }
  if (entryState === "inspect_first") {
    return "Pantry entry: inspect pantry items before cooking decisions.";
  }
  if (entryState === "support_only") {
    return "Pantry entry: safe pantry support is visible; no recipe recommendation.";
  }

  return "Pantry entry: no active pantry items available for cooking guidance.";
};

export const pantryCookingEntryResultFromGuide = (
  guide: PantryCookingGuideResult,
  input: PantryCookableSeedInput,
): PantryCookingEntryResult => {
  const entryState = entryStateFromGuide(guide);
  const headline = headlineFromEntryState(entryState);
  const guideCommand = commandWithOptions("fond pantry cookable status guide", input);
  const lines = [
    headline,
    safeHandoffLine(guide.safeHandoff),
    guide.inspectionPreview.length > 0
      ? `Inspect first: ${guide.inspectionPreview.join(", ")}`
      : null,
    guide.nextCommand ? `Primary read-only command: ${guide.nextCommand}` : null,
    `Guide: ${guideCommand}`,
    disclaimerLine,
  ].filter((line): line is string => line !== null);

  return {
    entryState,
    headline,
    primaryCommand: guide.nextCommand,
    primaryRoute: guide.nextRoute,
    guideCommand,
    guideRoute,
    statusClass: guide.statusClass,
    inspectionClass: guide.inspectionClass,
    readinessClass: guide.readinessClass,
    safeHandoff: guide.safeHandoff,
    inspectionPreview: guide.inspectionPreview,
    availableReadOnlyCommands: guide.availableReadOnlyCommands,
    nextStepClass: guide.nextStepClass,
    entryLines: lines,
    deferredBecause: [...guide.deferredBecause, "entry_only_deferred"],
    sourceActionName,
    provenance: {
      actionName,
      sourceActionName,
      actorId: guide.provenance.actorId,
      householdId: guide.provenance.householdId,
      correlationId: guide.provenance.correlationId,
    },
  };
};

export const pantryCookingEntryResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingEntryResult =>
  pantryCookingEntryResultFromGuide(pantryCookingGuideResultFromRows(rows, context, input), input);

export const createPantryCookingEntryAction = (
  options: CreatePantryCookingEntryActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingEntryResult,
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
        const result = pantryCookingEntryResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.entry", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          entryState: result.entryState,
          householdId: household.householdId,
          sourceActionName,
          statusClass: result.statusClass,
        });

        return result;
      }),
  });

export const pantryCookingEntry = createPantryCookingEntryAction();
