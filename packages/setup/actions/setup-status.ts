import { Effect } from "effect";

import { createDatabaseClient } from "@repo/database/client";
import {
  loadSetupStatus,
  type SetupStatusPersistenceResult,
} from "@repo/database/queries/setup-status";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext } from "@repo/runtime/actions/get-action-context";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { SetupStatusResult } from "@repo/setup/contracts/setup-status-result";

export interface CreateSetupStatusActionOptions {
  readonly connectionString?: string;
  readonly loadStatus?: (input: {
    readonly userId: string;
    readonly householdId: string;
  }) => Promise<SetupStatusPersistenceResult>;
}

const actionName = "setup.status" as const;

const load = (
  options: CreateSetupStatusActionOptions,
  input: { readonly userId: string; readonly householdId: string },
) =>
  Effect.tryPromise({
    try: async () => {
      if (options.loadStatus) return options.loadStatus(input);
      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });
      try {
        return await loadSetupStatus(client.db, input);
      } finally {
        await client.close();
      }
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "setup.status.persistence_failed",
        title: "Could not load setup status.",
        cause,
      }),
  });

export const createSetupStatusAction = (options: CreateSetupStatusActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as Record<string, never>,
    output: {} as SetupStatusResult,
    handler: () =>
      Effect.gen(function* () {
        const context = yield* getActionContext();
        const household = context.auth.household;
        if (!context.auth.authenticated || context.actor.kind === "anonymous" || !household) {
          return {
            bootstrapped: false,
            pantries: [],
            recipes: [],
            provenance: { actionName, mode: "local-dev" as const },
          };
        }
        const status = yield* load(options, {
          userId: context.actor.id,
          householdId: household.householdId,
        });
        return {
          bootstrapped: true,
          user: status.user ?? { id: context.actor.id, email: null, displayName: context.actor.id },
          household: { id: household.householdId, role: household.role },
          pantries: status.pantries,
          recipes: status.recipes,
          provenance: { actionName, mode: "local-dev" as const },
        };
      }),
  });

export const setupStatus = createSetupStatusAction();
