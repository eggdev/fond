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
import type { PantryContentsListInput } from "@repo/pantry/contracts/pantry-contents-list-input";
import type {
  PantryContentsListItem,
  PantryContentsListResult,
  PantryContentsListResultClass,
} from "@repo/pantry/contracts/pantry-contents-list-result";
import { freshnessStatusFor } from "@repo/pantry/domain/pantry-freshness";

export interface CreatePantryContentsListActionOptions {
  readonly connectionString?: string;
  readonly listContents?: (
    input: ListPantryContentsPersistenceInput,
  ) => Promise<readonly PantryItemPersistenceRow[]>;
}

const actionName = "pantry.contents.list" as const;
const lowConfidenceThreshold = 0.7;
const staleAfterMs = 30 * 24 * 60 * 60 * 1000;
const staleConfidencePenalty = 0.2;

const listContentsForHousehold = (
  options: CreatePantryContentsListActionOptions,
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
        code: "pantry.contents_list.persistence_failed",
        title: "Could not list pantry contents.",
        cause,
      }),
  });

const isStale = (row: PantryItemPersistenceRow, now: Date): boolean =>
  now.getTime() - row.eventTime.getTime() > staleAfterMs;

const effectiveConfidenceFor = (row: PantryItemPersistenceRow, stale: boolean): number =>
  Math.max(0, stale ? row.confidence - staleConfidencePenalty : row.confidence);

const toResultClass = (
  itemCount: number,
  lowConfidenceCount: number,
  staleCount: number,
  freshnessAttentionCount: number,
): PantryContentsListResultClass => {
  if (itemCount === 0) {
    return "empty";
  }

  if (lowConfidenceCount > 0 || staleCount > 0 || freshnessAttentionCount > 0) {
    return "attention_needed";
  }

  return "ok";
};

const toItem = (row: PantryItemPersistenceRow, now: Date): PantryContentsListItem => {
  const stale = isStale(row, now);
  const effectiveConfidence = effectiveConfidenceFor(row, stale);
  const freshnessStatus = freshnessStatusFor(row.estimatedExpirationAt, now);

  return {
    id: row.id,
    householdId: row.householdId,
    name: row.name,
    normalizedName: row.normalizedName,
    category: row.category,
    quantityEstimate: row.quantityEstimate,
    confidence: row.confidence,
    source: row.source,
    eventTime: row.eventTime.toISOString(),
    estimatedExpirationAt: row.estimatedExpirationAt?.toISOString() ?? null,
    insertedAt: row.insertedAt.toISOString(),
    correlationId: row.correlationId,
    interactionId: row.interactionId,
    signals: {
      effectiveConfidence,
      freshnessStatus,
      lowConfidence: row.confidence < lowConfidenceThreshold,
      stale,
    },
  };
};

const matchesAttention = (
  item: PantryContentsListItem,
  attention: PantryContentsListInput["attention"],
): boolean => {
  if (!attention) {
    return true;
  }

  if (attention === "low_confidence") {
    return item.signals.lowConfidence;
  }

  if (attention === "stale") {
    return item.signals.stale;
  }

  return item.signals.freshnessStatus === attention;
};

const normalizeFilterText = (value: string): string => value.trim().toLowerCase();

const matchesCategory = (item: PantryContentsListItem, category: string | undefined): boolean => {
  if (!category) {
    return true;
  }

  return item.category?.toLowerCase() === normalizeFilterText(category);
};

const matchesQuery = (item: PantryContentsListItem, query: string | undefined): boolean => {
  if (!query) {
    return true;
  }

  const normalizedQuery = normalizeFilterText(query);

  return (
    item.name.toLowerCase().includes(normalizedQuery) ||
    item.normalizedName.toLowerCase().includes(normalizedQuery)
  );
};

const filterItems = (
  items: readonly PantryContentsListItem[],
  input: PantryContentsListInput,
): PantryContentsListItem[] =>
  items.filter(
    (item) =>
      matchesAttention(item, input.attention) &&
      matchesCategory(item, input.category) &&
      matchesQuery(item, input.query),
  );

const toResult = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryContentsListInput,
): PantryContentsListResult => {
  const items = filterItems(
    rows
      .filter((row) => row.householdId === context.householdId && row.removedAt === null)
      .map((row) => toItem(row, context.now)),
    input,
  );
  const lowConfidenceCount = items.filter((item) => item.signals.lowConfidence).length;
  const staleCount = items.filter((item) => item.signals.stale).length;
  const expiredCount = items.filter((item) => item.signals.freshnessStatus === "expired").length;
  const useSoonCount = items.filter((item) => item.signals.freshnessStatus === "use_soon").length;
  const unknownCount = items.filter((item) => item.signals.freshnessStatus === "unknown").length;
  const resultClass = toResultClass(
    items.length,
    lowConfidenceCount,
    staleCount,
    expiredCount + useSoonCount,
  );

  return {
    items,
    summary: {
      itemCount: items.length,
      lowConfidenceCount,
      staleCount,
      freshness: {
        expiredCount,
        unknownCount,
        useSoonCount,
      },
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

export const createPantryContentsListAction = (
  options: CreatePantryContentsListActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryContentsListInput,
    output: {} as PantryContentsListResult,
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

        context.logger.info("pantry.contents.list", {
          actionName,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          itemCount: result.summary.itemCount,
          lowConfidenceCount: result.summary.lowConfidenceCount,
          expiredFreshnessCount: result.summary.freshness.expiredCount,
          resultClass: result.summary.resultClass,
          staleCount: result.summary.staleCount,
          unknownFreshnessCount: result.summary.freshness.unknownCount,
          useSoonFreshnessCount: result.summary.freshness.useSoonCount,
        });

        return result;
      }),
  });

export const pantryContentsList = createPantryContentsListAction();
