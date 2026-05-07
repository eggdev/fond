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
import type { PantryCookableSeedInput } from "@repo/pantry/contracts/pantry-cookable-seed-input";
import type {
  PantryCookableSeedResult,
  PantryCookableSeedResultClass,
} from "@repo/pantry/contracts/pantry-cookable-seed-result";
import type {
  PantryCookableCandidate,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";

export interface CreatePantryCookableSeedActionOptions {
  readonly connectionString?: string;
  readonly listContents?: (
    input: ListPantryContentsPersistenceInput,
  ) => Promise<readonly PantryItemPersistenceRow[]>;
}

const actionName = "pantry.cookable.seed" as const;
export const pantryCookableSeedDefaultSafeLimit = 5;

export const listContentsForPantryCookableSeedHousehold = (
  options: CreatePantryCookableSeedActionOptions,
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
        code: "pantry.cookable_seed.persistence_failed",
        title: "Could not build pantry cooking seed.",
        cause,
      }),
  });

const resultClassFor = (
  activeCount: number,
  anchor: PantryCookableCandidate | null,
  anchorWasSupportOnly: boolean,
): PantryCookableSeedResultClass => {
  if (activeCount === 0) {
    return "empty";
  }
  if (anchor === null) {
    return "no_safe_candidates";
  }
  return anchorWasSupportOnly ? "support_only" : "ready";
};

const seedFor = (
  resultClass: PantryCookableSeedResultClass,
  anchor: PantryCookableCandidate | null,
): string => {
  if (resultClass === "empty") {
    return "No active pantry items to seed.";
  }
  if (resultClass === "no_safe_candidates") {
    return "No safe pantry seed right now. Check risky items before cooking.";
  }
  if (resultClass === "support_only" && anchor) {
    return `No urgent cook-first item. Start from ${anchor.name} as a safe pantry seed.`;
  }

  return `Start from ${anchor?.name ?? "the anchor"} as the pantry seed.`;
};

const classifyRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): {
  readonly activeRows: readonly PantryItemPersistenceRow[];
  readonly focus: PantryCookableCandidate[];
  readonly supporting: PantryCookableCandidate[];
  readonly checkFirst: PantryCookableRiskyCandidate[];
} => {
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

  return { activeRows, focus, supporting, checkFirst };
};

const selectSeed = (
  focus: readonly PantryCookableCandidate[],
  supporting: readonly PantryCookableCandidate[],
  limit: number,
): {
  readonly anchor: PantryCookableCandidate | null;
  readonly anchorWasSupportOnly: boolean;
  readonly companions: readonly PantryCookableCandidate[];
} => {
  const safe = [...focus, ...supporting].sort(pantryCookableByCookingPriority).slice(0, limit);
  const anchor = safe[0] ?? null;

  return {
    anchor,
    anchorWasSupportOnly: anchor?.freshnessStatus === "fresh",
    companions: anchor ? safe.filter((candidate) => candidate.id !== anchor.id) : [],
  };
};

export const pantryCookableSeedResultFromRows = (
  rows: readonly PantryItemPersistenceRow[],
  context: {
    readonly actorId: string;
    readonly correlationId: string;
    readonly householdId: string;
    readonly now: Date;
  },
  input: PantryCookableSeedInput,
): PantryCookableSeedResult => {
  const { activeRows, focus, supporting, checkFirst } = classifyRows(rows, context, input);
  const { anchor, anchorWasSupportOnly, companions } = selectSeed(
    focus,
    supporting,
    input.limit ?? pantryCookableSeedDefaultSafeLimit,
  );
  const resultClass = resultClassFor(activeRows.length, anchor, anchorWasSupportOnly);

  return {
    resultClass,
    anchor,
    companions,
    checkFirst,
    seed: seedFor(resultClass, anchor),
    provenance: {
      actionName,
      actorId: context.actorId,
      householdId: context.householdId,
      correlationId: context.correlationId,
    },
  };
};

export const createPantryCookableSeedAction = (
  options: CreatePantryCookableSeedActionOptions = {},
) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as PantryCookableSeedInput,
    output: {} as PantryCookableSeedResult,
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
        const result = pantryCookableSeedResultFromRows(
          rows,
          {
            actorId: actor.id,
            correlationId: context.request.correlationId,
            householdId: household.householdId,
            now,
          },
          input,
        );

        context.logger.info("pantry.cookable.seed", {
          actionName,
          anchorId: result.anchor?.id ?? null,
          checkFirstCount: result.checkFirst.length,
          companionCount: result.companions.length,
          correlationId: context.request.correlationId,
          durationMs: Math.max(0, performance.now() - startedAt),
          householdId: household.householdId,
          resultClass: result.resultClass,
        });

        return result;
      }),
  });

export const pantryCookableSeed = createPantryCookableSeedAction();
