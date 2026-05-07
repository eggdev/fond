import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient } from "@repo/database/client";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import {
  listPantryContents,
  type ListPantryContentsInput as ListPantryContentsPersistenceInput,
} from "@repo/database/queries/list-pantry-contents";
import {
  pantryCookableByCookingPriority,
  pantryCookableRiskReasonsFor,
  pantryCookableRiskyByCookingPriority,
  pantryCookableToCandidate,
} from "@repo/pantry/actions/pantry-cookable-list";
import type { PantryCookableBriefInput } from "@repo/pantry/contracts/pantry-cookable-brief-input";
import type {
  PantryCookableBriefResult,
  PantryCookableBriefResultClass,
} from "@repo/pantry/contracts/pantry-cookable-brief-result";
import type {
  PantryCookableCandidate,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";

export interface CreatePantryCookableBriefActionOptions {
  readonly connectionString?: string;
  readonly listContents?: (
    input: ListPantryContentsPersistenceInput,
  ) => Promise<readonly PantryItemPersistenceRow[]>;
}

const actionName = "pantry.cookable.brief" as const;
const defaultSafeLimit = 5;

const listContentsForHousehold = (
  options: CreatePantryCookableBriefActionOptions,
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
        code: "pantry.cookable_brief.persistence_failed",
        title: "Could not build pantry cooking brief.",
        cause,
      }),
  });

const applySafeLimit = (
  focus: PantryCookableCandidate[],
  supporting: PantryCookableCandidate[],
  limit: number,
): {
  readonly focus: PantryCookableCandidate[];
  readonly supporting: PantryCookableCandidate[];
} => {
  const safe = [...focus, ...supporting].sort(pantryCookableByCookingPriority).slice(0, limit);

  return {
    focus: safe.filter((candidate) => candidate.freshnessStatus === "use_soon"),
    supporting: safe.filter((candidate) => candidate.freshnessStatus === "fresh"),
  };
};

const resultClassFor = (
  activeCount: number,
  focusCount: number,
  supportingCount: number,
): PantryCookableBriefResultClass => {
  if (activeCount === 0) {
    return "empty";
  }
  if (focusCount > 0) {
    return "ready";
  }
  if (supportingCount > 0) {
    return "support_only";
  }
  return "no_safe_candidates";
};

const names = (items: readonly PantryCookableCandidate[]) =>
  items.map((item) => item.name).join(", ");

const briefFor = (
  resultClass: PantryCookableBriefResultClass,
  focus: readonly PantryCookableCandidate[],
  supporting: readonly PantryCookableCandidate[],
): string => {
  if (resultClass === "empty") {
    return "No active pantry items to brief.";
  }
  if (resultClass === "no_safe_candidates") {
    return "No safe pantry candidates right now. Check risky items before cooking.";
  }
  if (resultClass === "support_only") {
    return `No urgent cook-first item. Safe support ingredients: ${names(supporting)}.`;
  }

  const supportSuffix =
    supporting.length > 0 ? ` Safe support ingredients: ${names(supporting)}.` : "";
  return `Focus on ${names(focus)} before lower-urgency ingredients.${supportSuffix}`;
};

const toResult = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableBriefInput,
): PantryCookableBriefResult => {
  const activeRows = rows.filter(
    (row) => row.householdId === context.householdId && row.removedAt === null,
  );
  const focus: PantryCookableCandidate[] = [];
  const supporting: PantryCookableCandidate[] = [];
  const checkFirst: PantryCookableRiskyCandidate[] = [];

  for (const row of activeRows) {
    const candidate = pantryCookableToCandidate(row, context.now);
    const reasons = pantryCookableRiskReasonsFor(candidate, row, context.now);

    if (reasons.length > 0) {
      if (candidate.freshnessStatus !== "unknown" || input.includeRisky === true) {
        checkFirst.push({ ...candidate, reasons });
      }
      continue;
    }

    if (candidate.freshnessStatus === "use_soon") {
      focus.push(candidate);
    } else if (candidate.freshnessStatus === "fresh") {
      supporting.push(candidate);
    }
  }

  focus.sort(pantryCookableByCookingPriority);
  supporting.sort(pantryCookableByCookingPriority);
  checkFirst.sort(pantryCookableRiskyByCookingPriority);

  const limitedSafe = applySafeLimit(focus, supporting, input.limit ?? defaultSafeLimit);
  const resultClass = resultClassFor(
    activeRows.length,
    limitedSafe.focus.length,
    limitedSafe.supporting.length,
  );

  return {
    resultClass,
    focus: limitedSafe.focus,
    supporting: limitedSafe.supporting,
    checkFirst,
    brief: briefFor(resultClass, limitedSafe.focus, limitedSafe.supporting),
    provenance: {
      actionName,
      actorId: context.actorId,
      householdId: context.householdId,
      correlationId: context.correlationId,
    },
  };
};

export const createPantryCookableBriefAction = (
  options: CreatePantryCookableBriefActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableBriefInput,
    output: {} as PantryCookableBriefResult,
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

        context.logger.info("pantry.cookable.brief", {
          actionName,
          checkFirstCount: result.checkFirst.length,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          focusCount: result.focus.length,
          householdId: household.householdId,
          resultClass: result.resultClass,
          supportingCount: result.supporting.length,
        });

        return result;
      }),
  });

export const pantryCookableBrief = createPantryCookableBriefAction();
