import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient } from "@repo/database/client";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import {
  listPantryContents,
  type ListPantryContentsInput as ListPantryContentsPersistenceInput,
} from "@repo/database/queries/list-pantry-contents";
import type { PantryCookableExplainInput } from "@repo/pantry/contracts/pantry-cookable-explain-input";
import type {
  PantryCookableExplainResult,
  PantryCookableExplainResultClass,
} from "@repo/pantry/contracts/pantry-cookable-explain-result";
import type { PantryCookableCandidate } from "@repo/pantry/contracts/pantry-cookable-list-result";
import { normalizePantryItemName } from "@repo/pantry/domain/normalize-pantry-item-name";
import {
  pantryCookableByCookingPriority,
  pantryCookableRiskReasonsFor,
  pantryCookableToCandidate,
} from "@repo/pantry/actions/pantry-cookable-list";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";

export interface CreatePantryCookableExplainActionOptions {
  readonly connectionString?: string;
  readonly listContents?: (
    input: ListPantryContentsPersistenceInput,
  ) => Promise<readonly PantryItemPersistenceRow[]>;
}

const actionName = "pantry.cookable.explain" as const;

const listContentsForHousehold = (
  options: CreatePantryCookableExplainActionOptions,
  input: ListPantryContentsPersistenceInput,
) =>
  Effect.tryPromise({
    try: async () => {
      if (options.listContents) {
        return options.listContents(input);
      }

      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });

      try {
        return await listPantryContents(client.db, input);
      } finally {
        await client.close();
      }
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "pantry.cookable_explain.persistence_failed",
        title: "Could not explain pantry cookable item.",
        cause,
      }),
  });

const resultClassFor = (
  candidate: PantryCookableCandidate,
  reasons: readonly string[],
): PantryCookableExplainResultClass => {
  if (reasons.length > 0) {
    return "check_first";
  }
  return candidate.freshnessStatus === "use_soon" ? "safe_primary" : "safe_supporting";
};

const explainFound = (
  candidate: PantryCookableCandidate,
  reasons: readonly string[],
  resultClass: PantryCookableExplainResultClass,
) => {
  if (resultClass === "safe_primary") {
    return `${candidate.name} is cook-first because it is use-soon.`;
  }
  if (resultClass === "safe_supporting") {
    return `${candidate.name} is good support, not the top cook-first driver.`;
  }
  return `${candidate.name} needs check first: ${reasons.map((reason) => reason.replace(/_/g, " ")).join(", ")}.`;
};

const notFoundResult = (
  name: string,
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
  },
): PantryCookableExplainResult => ({
  item: null,
  matchedCount: 0,
  reasons: [],
  resultClass: "not_found",
  explanation: `No active pantry item named ${normalizePantryItemName(name)} was found.`,
  provenance: {
    actionName,
    actorId: context.actorId,
    householdId: context.householdId,
    correlationId: context.correlationId,
  },
});

const toResult = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableExplainInput,
): PantryCookableExplainResult => {
  const normalizedName = normalizePantryItemName(input.name);
  const matches = rows
    .filter(
      (row) =>
        row.householdId === context.householdId &&
        row.removedAt === null &&
        row.normalizedName === normalizedName,
    )
    .map((row) => {
      const candidate = pantryCookableToCandidate(row, context.now);
      return {
        candidate,
        reasons: pantryCookableRiskReasonsFor(candidate, row, context.now),
      };
    })
    .sort((left, right) => {
      const leftRisk = left.reasons.length > 0 ? 1 : 0;
      const rightRisk = right.reasons.length > 0 ? 1 : 0;
      if (leftRisk !== rightRisk) {
        return leftRisk - rightRisk;
      }
      return pantryCookableByCookingPriority(left.candidate, right.candidate);
    });

  const selected = matches[0];
  if (!selected) {
    return notFoundResult(input.name, context);
  }

  const resultClass = resultClassFor(selected.candidate, selected.reasons);

  return {
    item: selected.candidate,
    matchedCount: matches.length,
    reasons: selected.reasons,
    resultClass,
    explanation: explainFound(selected.candidate, selected.reasons, resultClass),
    provenance: {
      actionName,
      actorId: context.actorId,
      householdId: context.householdId,
      correlationId: context.correlationId,
    },
  };
};

export const createPantryCookableExplainAction = (
  options: CreatePantryCookableExplainActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableExplainInput,
    output: {} as PantryCookableExplainResult,
    handler: (input) =>
      Effect.gen(function* () {
        const startedAt = performance.now();
        const context = yield* getActionContext();
        const actor = yield* requireAuthenticatedActor(context.actor, context.auth);
        const household = yield* requireHouseholdContext(context.auth);
        const now = context.clock.now();
        const rows = yield* listContentsForHousehold(options, {
          householdId: household.householdId,
        });
        const result = toResult(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cookable.explain", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          matchedCount: result.matchedCount,
          resultClass: result.resultClass,
        });

        return result;
      }),
  });

export const pantryCookableExplain = createPantryCookableExplainAction();
