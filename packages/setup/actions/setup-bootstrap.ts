import { Effect } from "effect";

import { createDatabaseClient } from "@repo/database/client";
import {
  bootstrapLocalSetup,
  type BootstrapLocalSetupInput,
  type BootstrapLocalSetupResult,
} from "@repo/database/queries/bootstrap-local-setup";
import { defineAction } from "@repo/runtime/actions/define-action";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { SetupBootstrapInput } from "@repo/setup/contracts/setup-bootstrap-input";
import type { SetupBootstrapResult } from "@repo/setup/contracts/setup-bootstrap-result";

export interface CreateSetupBootstrapActionOptions {
  readonly connectionString?: string;
  readonly bootstrap?: (input: BootstrapLocalSetupInput) => Promise<BootstrapLocalSetupResult>;
}

const actionName = "setup.bootstrap" as const;

const cleanText = (value: unknown, fieldName: string): string => {
  if (typeof value !== "string") {
    throw createApplicationProblemError({
      category: "input",
      code: "setup.bootstrap.invalid_input",
      title: "Invalid setup bootstrap input.",
      detail: `${fieldName} must be a string.`,
    });
  }
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length === 0) {
    throw createApplicationProblemError({
      category: "input",
      code: "setup.bootstrap.invalid_input",
      title: "Invalid setup bootstrap input.",
      detail: `${fieldName} cannot be blank.`,
    });
  }
  return cleaned;
};

const validate = (input: SetupBootstrapInput): BootstrapLocalSetupInput => ({
  userEmail: cleanText((input as unknown as Record<string, unknown>).userEmail, "userEmail"),
  userName: cleanText((input as unknown as Record<string, unknown>).userName, "userName"),
  householdName: cleanText(
    (input as unknown as Record<string, unknown>).householdName,
    "householdName",
  ),
  pantryName: cleanText((input as unknown as Record<string, unknown>).pantryName, "pantryName"),
});

const persistBootstrap = (
  options: CreateSetupBootstrapActionOptions,
  input: BootstrapLocalSetupInput,
) =>
  Effect.tryPromise({
    try: async () => {
      if (options.bootstrap) return options.bootstrap(input);
      const client = createDatabaseClient({
        connectionString: options.connectionString,
        maxConnections: 1,
      });
      try {
        return await bootstrapLocalSetup(client.db, input);
      } finally {
        await client.close();
      }
    },
    catch: (cause) =>
      createApplicationProblemError({
        category: "infrastructure",
        code: "setup.bootstrap.persistence_failed",
        title: "Could not bootstrap local Fond setup.",
        cause,
      }),
  });

export const createSetupBootstrapAction = (options: CreateSetupBootstrapActionOptions = {}) =>
  defineAction({
    name: actionName,
    kind: "atomic",
    visibility: "public",
    transactional: false,
    capabilities: [] as const,
    input: {} as SetupBootstrapInput,
    output: {} as SetupBootstrapResult,
    handler: (input) =>
      Effect.gen(function* () {
        const result = yield* persistBootstrap(options, validate(input));
        return { ...result, provenance: { actionName, mode: "local-dev" as const } };
      }),
  });

export const setupBootstrap = createSetupBootstrapAction();
