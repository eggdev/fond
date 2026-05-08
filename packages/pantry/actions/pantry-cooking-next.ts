import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import type { PantryItemPersistenceRow } from "@repo/pantry/contracts/pantry-item-read-model";
import {
  listContentsForPantryCookableSeedHousehold,
  type CreatePantryCookableSeedActionOptions,
} from "@repo/pantry/actions/pantry-cookable-seed";
import {
  pantryCookingStatusExplanationResultFromRows,
  type CreatePantryCookingStatusExplanationActionOptions,
} from "@repo/pantry/actions/pantry-cooking-status-explanation";
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type { PantryCookingNextResult } from "@repo/pantry/contracts/pantry-cooking-next-result";
import type { PantryCookingStatusExplanationResult } from "@repo/pantry/contracts/pantry-cooking-status-explanation-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";

export type CreatePantryCookingNextActionOptions =
  CreatePantryCookingStatusExplanationActionOptions & CreatePantryCookableSeedActionOptions;

const actionName = "pantry.cooking.next" as const;
const sourceActionName = "pantry.cooking.status.explain" as const;
const statusRoute = "/pantry/cookable/status" as const;
const explanationRoute = "/pantry/cookable/status/explain" as const;
const inspectionRoute = "/pantry/cookable/readiness/inspection" as const;
const handoffRoute = "/pantry/cookable/handoff" as const;

const deferredBecause = [
  "recipe_generation_deferred",
  "grocery_generation_deferred",
  "pantry_mutation_deferred",
  "cooking_session_deferred",
] as const;

const queryStringFromCommand = (command: string) => {
  const params = new URLSearchParams();
  const limitMatch = /(?:^| )--limit (\d+)(?: |$)/.exec(command);
  if (limitMatch) {
    params.set("limit", limitMatch[1]);
  }
  if (/(?:^| )--include-risky(?: |$)/.test(command)) {
    params.set("includeRisky", "true");
  }

  const query = params.toString();
  return query ? `?${query}` : "";
};

const routeForCommand = (command: string | null): string | null => {
  if (!command) {
    return null;
  }
  const query = queryStringFromCommand(command);
  if (command.startsWith("fond pantry cookable ready inspect")) {
    return `${inspectionRoute}${query}`;
  }
  if (command.startsWith("fond pantry cookable handoff")) {
    return `${handoffRoute}${query}`;
  }
  if (command.startsWith("fond pantry cookable status why")) {
    return `${explanationRoute}${query}`;
  }

  return null;
};

const firstCommandStartingWith = (commands: readonly string[], prefix: string) =>
  commands.find((command) => command.startsWith(prefix)) ?? null;

const explainFallbackCommand = (explanation: PantryCookingStatusExplanationResult) => {
  if (explanation.statusClass === "empty") {
    return null;
  }
  const suffix = queryStringFromCommand(explanation.whyLines.join(" "))
    .replace("?", "")
    .replace(/&/g, " ")
    .replace(/includeRisky=true/g, "--include-risky")
    .replace(/limit=(\d+)/g, "--limit $1")
    .trim();
  return suffix ? `fond pantry cookable status why ${suffix}` : "fond pantry cookable status why";
};

const selectNextCommand = (explanation: PantryCookingStatusExplanationResult) => {
  const commands = explanation.nextReadOnlyCommands;
  if (explanation.statusClass === "ready") {
    const command = firstCommandStartingWith(commands, "fond pantry cookable handoff");
    if (command) {
      return { nextCommand: command, nextStepClass: "open_handoff" as const };
    }
  }
  if (
    explanation.statusClass === "ready_with_inspection" ||
    explanation.statusClass === "blocked_by_inspection"
  ) {
    const command = firstCommandStartingWith(commands, "fond pantry cookable ready inspect");
    if (command) {
      return { nextCommand: command, nextStepClass: "inspect_first" as const };
    }
  }
  if (explanation.statusClass === "empty") {
    return { nextCommand: null, nextStepClass: "no_read_only_step" as const };
  }

  return {
    nextCommand: explainFallbackCommand(explanation),
    nextStepClass: "explain_status" as const,
  };
};

const whyNextFor = (
  explanation: PantryCookingStatusExplanationResult,
  selection: ReturnType<typeof selectNextCommand>,
): readonly string[] => {
  if (selection.nextStepClass === "open_handoff") {
    return [
      "Status is ready, so open the existing read-only handoff detail. No inspection is required.",
      "No recipe generated; no pantry mutation queued.",
    ];
  }
  if (selection.nextStepClass === "inspect_first") {
    const supportLine =
      explanation.readinessClass === "support_only_ready"
        ? " This is pantry support/status, not a recipe recommendation."
        : "";
    return [
      `Status is ${explanation.statusClass.replace(/_/g, " ")}, so inspect check-first pantry items before opening the handoff.${supportLine}`,
      "No recipe generated; no pantry mutation queued.",
    ];
  }
  if (selection.nextStepClass === "explain_status") {
    return [
      "No deeper read-only detail command is available, so explain the current read-only status instead.",
      "No recipe generated; no pantry mutation queued.",
    ];
  }

  return [
    "No active pantry items are available to route into a cooking detail command.",
    "No recipe generated; no pantry mutation queued.",
  ];
};

export const pantryCookingNextResultFromExplanation = (
  explanation: PantryCookingStatusExplanationResult,
): PantryCookingNextResult => {
  const selection = selectNextCommand(explanation);

  return {
    statusClass: explanation.statusClass,
    inspectionClass: explanation.inspectionClass,
    readinessClass: explanation.readinessClass,
    safeHandoff: explanation.safeHandoff,
    inspectionPreview: explanation.inspectionPreview,
    availableReadOnlyCommands: explanation.nextReadOnlyCommands,
    nextStepClass: selection.nextStepClass,
    nextCommand: selection.nextCommand,
    nextRoute: routeForCommand(selection.nextCommand),
    whyNext: whyNextFor(explanation, selection),
    deferredBecause,
    sourceActionName,
    statusRoute,
    explanationRoute,
    provenance: {
      actionName,
      sourceActionName,
      actorId: explanation.provenance.actorId,
      householdId: explanation.provenance.householdId,
      correlationId: explanation.provenance.correlationId,
    },
  };
};

export const pantryCookingNextResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookingNextResult =>
  pantryCookingNextResultFromExplanation(
    pantryCookingStatusExplanationResultFromRows(rows, context, input),
  );

export const createPantryCookingNextAction = (options: CreatePantryCookingNextActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookingNextResult,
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
        const result = pantryCookingNextResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cooking.next", {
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

export const pantryCookingNext = createPantryCookingNextAction();
