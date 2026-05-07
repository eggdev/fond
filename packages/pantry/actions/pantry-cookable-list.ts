import { Effect } from "effect";

import { requireAuthenticatedActor } from "@repo/auth/policies/require-authenticated-actor";
import { requireHouseholdContext } from "@repo/auth/policies/require-household-context";
import { createDatabaseClient } from "@repo/database/client";
import {
  listPantryContents,
  type ListPantryContentsInput as ListPantryContentsPersistenceInput,
} from "@repo/database/queries/list-pantry-contents";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { PantryCookableListInput } from "@repo/pantry/contracts/pantry-cookable-list-input";
import type {
  PantryCookableCandidate,
  PantryCookableListResult,
  PantryCookableListResultClass,
  PantryCookableRiskReason,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";
import { freshnessStatusFor } from "@repo/pantry/domain/pantry-freshness";

export interface CreatePantryCookableListActionOptions {
  readonly connectionString?: string;
  readonly listContents?: (
    input: ListPantryContentsPersistenceInput,
  ) => Promise<readonly PantryItemPersistenceRow[]>;
}

const actionName = "pantry.cookable.list" as const;
export const pantryCookableSafeConfidenceThreshold = 0.5;
export const pantryCookableStaleAfterMs = 30 * 24 * 60 * 60 * 1000;
export const pantryCookableStaleConfidencePenalty = 0.2;

const listContentsForHousehold = (
  options: CreatePantryCookableListActionOptions,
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
        code: "pantry.cookable_list.persistence_failed",
        title: "Could not list pantry cookable candidates.",
        cause,
      }),
  });

export const pantryCookableIsStale = (row: PantryItemPersistenceRow, now: Date): boolean =>
  now.getTime() - row.eventTime.getTime() > pantryCookableStaleAfterMs;

export const pantryCookableEffectiveConfidenceFor = (
  row: PantryItemPersistenceRow,
  stale: boolean,
): number =>
  Math.max(0, stale ? row.confidence - pantryCookableStaleConfidencePenalty : row.confidence);

export const pantryCookableToCandidate = (
  row: PantryItemPersistenceRow,
  now: Date,
): PantryCookableCandidate => {
  const stale = pantryCookableIsStale(row, now);

  return {
    id: row.id,
    name: row.name,
    normalizedName: row.normalizedName,
    quantityEstimate: row.quantityEstimate,
    category: row.category,
    estimatedExpirationAt: row.estimatedExpirationAt?.toISOString() ?? null,
    freshnessStatus: freshnessStatusFor(row.estimatedExpirationAt, now),
    effectiveConfidence: pantryCookableEffectiveConfidenceFor(row, stale),
  };
};

export const pantryCookableRiskReasonsFor = (
  candidate: PantryCookableCandidate,
  row: PantryItemPersistenceRow,
  now: Date,
): PantryCookableRiskReason[] => {
  const reasons: PantryCookableRiskReason[] = [];

  if (candidate.freshnessStatus === "expired") {
    reasons.push("expired");
  }
  if (candidate.freshnessStatus === "unknown") {
    reasons.push("unknown_freshness");
  }
  if (candidate.effectiveConfidence < pantryCookableSafeConfidenceThreshold) {
    reasons.push("low_confidence");
  }
  if (pantryCookableIsStale(row, now)) {
    reasons.push("stale");
  }

  return reasons;
};

const expirationTime = (candidate: PantryCookableCandidate): number =>
  candidate.estimatedExpirationAt
    ? new Date(candidate.estimatedExpirationAt).getTime()
    : Number.MAX_SAFE_INTEGER;

export const pantryCookableByCookingPriority = (
  left: PantryCookableCandidate,
  right: PantryCookableCandidate,
): number => {
  const freshnessRank = (candidate: PantryCookableCandidate) =>
    candidate.freshnessStatus === "use_soon" ? 0 : candidate.freshnessStatus === "fresh" ? 1 : 2;
  const rankDelta = freshnessRank(left) - freshnessRank(right);
  if (rankDelta !== 0) {
    return rankDelta;
  }

  const expirationDelta = expirationTime(left) - expirationTime(right);
  if (expirationDelta !== 0) {
    return expirationDelta;
  }

  return left.normalizedName.localeCompare(right.normalizedName);
};

export const pantryCookableRiskyByCookingPriority = (
  left: PantryCookableRiskyCandidate,
  right: PantryCookableRiskyCandidate,
): number => {
  const expirationDelta = expirationTime(left) - expirationTime(right);
  if (expirationDelta !== 0) {
    return expirationDelta;
  }

  return left.normalizedName.localeCompare(right.normalizedName);
};

const applySafeLimit = (
  primary: PantryCookableCandidate[],
  supporting: PantryCookableCandidate[],
  limit: number | undefined,
): {
  readonly primary: PantryCookableCandidate[];
  readonly supporting: PantryCookableCandidate[];
} => {
  if (limit === undefined) {
    return { primary, supporting };
  }

  const safe = [...primary, ...supporting].sort(pantryCookableByCookingPriority).slice(0, limit);

  return {
    primary: safe.filter((candidate) => candidate.freshnessStatus === "use_soon"),
    supporting: safe.filter((candidate) => candidate.freshnessStatus === "fresh"),
  };
};

const toResultClass = (
  sourceItemCount: number,
  primaryCount: number,
  supportingCount: number,
): PantryCookableListResultClass => {
  if (sourceItemCount === 0) {
    return "empty";
  }

  if (primaryCount === 0 && supportingCount === 0) {
    return "no_safe_candidates";
  }

  return "ok";
};

const toResult = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableListInput,
): PantryCookableListResult => {
  const activeRows = rows.filter(
    (row) => row.householdId === context.householdId && row.removedAt === null,
  );
  const primary: PantryCookableCandidate[] = [];
  const supporting: PantryCookableCandidate[] = [];
  const risky: PantryCookableRiskyCandidate[] = [];

  for (const row of activeRows) {
    const candidate = pantryCookableToCandidate(row, context.now);
    const reasons = pantryCookableRiskReasonsFor(candidate, row, context.now);

    if (reasons.length > 0) {
      if (candidate.freshnessStatus !== "unknown" || input.includeRisky === true) {
        risky.push({ ...candidate, reasons });
      }
      continue;
    }

    if (candidate.freshnessStatus === "use_soon") {
      primary.push(candidate);
    } else if (candidate.freshnessStatus === "fresh") {
      supporting.push(candidate);
    }
  }

  primary.sort(pantryCookableByCookingPriority);
  supporting.sort(pantryCookableByCookingPriority);
  risky.sort(pantryCookableRiskyByCookingPriority);

  const limitedSafe = applySafeLimit(primary, supporting, input.limit);
  const resultClass = toResultClass(
    activeRows.length,
    limitedSafe.primary.length,
    limitedSafe.supporting.length,
  );

  return {
    primary: limitedSafe.primary,
    supporting: limitedSafe.supporting,
    risky,
    summary: {
      primaryCount: limitedSafe.primary.length,
      supportingCount: limitedSafe.supporting.length,
      riskyCount: risky.length,
      resultClass,
    },
    provenance: {
      actionName,
      actorId: context.actorId,
      householdId: context.householdId,
      correlationId: context.correlationId,
    },
  };
};

export const createPantryCookableListAction = (
  options: CreatePantryCookableListActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableListInput,
    output: {} as PantryCookableListResult,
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

        context.logger.info("pantry.cookable.list", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          primaryCount: result.summary.primaryCount,
          resultClass: result.summary.resultClass,
          riskyCount: result.summary.riskyCount,
          supportingCount: result.summary.supportingCount,
        });

        return result;
      }),
  });

export const pantryCookableList = createPantryCookableListAction();
