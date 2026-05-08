import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import {
  pantryCookingNextResultFromRows,
  type CreatePantryCookingNextActionOptions,
} from "@repo/pantry/actions/pantry-cooking-next";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingGuideResult } from "@repo/pantry/contracts/pantry-cooking-guide-result";
import type { PantryCookingNextResult } from "@repo/pantry/contracts/pantry-cooking-next-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingGuideActionOptions = CreatePantryCookingNextActionOptions &
  CreatePantryCookableSeedActionOptions;

const actionName = "pantry.cooking.guide" as const;
const sourceActionName = "pantry.cooking.next" as const;
const nextRouteSource = "/pantry/cookable/status/next" as const;
const statusRoute = "/pantry/cookable/status" as const;
const explanationRoute = "/pantry/cookable/status/explain" as const;
const disclaimerLine = "No recipe generated; no groceries suggested; no pantry mutation queued.";

const handoffNames = (safeHandoff: PantryCookingNextResult["safeHandoff"]): readonly string[] =>
  [safeHandoff.anchorName, ...safeHandoff.companionNames].filter((name): name is string =>
    Boolean(name),
  );

const compactSection = (title: string, lines: readonly string[]) => ({ title, lines });

export const pantryCookingGuideResultFromNext = (
  next: PantryCookingNextResult,
): PantryCookingGuideResult => {
  const safeNames = handoffNames(next.safeHandoff);
  const statusLines = [`Pantry cooking status: ${next.statusClass}`];
  const safeHandoffLines = safeNames.length > 0 ? [`Safe handoff: ${safeNames.join(" + ")}`] : [];
  const inspectionLines =
    next.inspectionPreview.length > 0
      ? [`Inspect first: ${next.inspectionPreview.join(", ")}`]
      : [];
  const nextStepLines = next.nextCommand
    ? [`Next read-only step: ${next.nextCommand}`]
    : next.statusClass === "empty"
      ? ["No active pantry items are available for read-only cooking guidance."]
      : [];
  const availableReadOnlyLines =
    next.availableReadOnlyCommands.length > 0
      ? [`Available read-only details: ${next.availableReadOnlyCommands.join("; ")}`]
      : [];
  const deferralLines = [
    ...(next.readinessClass === "support_only_ready"
      ? ["This is pantry support/status, not a recipe recommendation."]
      : []),
    disclaimerLine,
  ];
  const guideSections: PantryCookingGuideResult["guideSections"] = [
    { id: "status", ...compactSection("Status", statusLines) },
    { id: "safe_handoff", ...compactSection("Safe handoff", safeHandoffLines) },
    { id: "inspection", ...compactSection("Inspection", inspectionLines) },
    { id: "next_step", ...compactSection("Next step", nextStepLines) },
    {
      id: "available_read_only_details",
      ...compactSection("Available read-only details", availableReadOnlyLines),
    },
    { id: "deferrals", ...compactSection("Deferrals", deferralLines) },
  ];

  return {
    statusClass: next.statusClass,
    inspectionClass: next.inspectionClass,
    readinessClass: next.readinessClass,
    safeHandoff: next.safeHandoff,
    inspectionPreview: next.inspectionPreview,
    availableReadOnlyCommands: next.availableReadOnlyCommands,
    nextStepClass: next.nextStepClass,
    nextCommand: next.nextCommand,
    nextRoute: next.nextRoute,
    guideLines: guideSections.flatMap((section) => section.lines),
    guideSections,
    deferredBecause: [...next.deferredBecause, "guide_only_deferred"],
    sourceActionName,
    nextRouteSource,
    statusRoute,
    explanationRoute,
    provenance: {
      actionName,
      sourceActionName,
      actorId: next.provenance.actorId,
      householdId: next.provenance.householdId,
      correlationId: next.provenance.correlationId,
    },
  };
};

export const pantryCookingGuideResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingGuideResult =>
  pantryCookingGuideResultFromNext(pantryCookingNextResultFromRows(rows, context, input));

export const createPantryCookingGuideAction = (
  options: CreatePantryCookingGuideActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingGuideResult,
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
        const result = pantryCookingGuideResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.guide", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          nextStepClass: result.nextStepClass,
          sourceActionName,
          statusClass: result.statusClass,
        });

        return result;
      }),
  });

export const pantryCookingGuide = createPantryCookingGuideAction();
