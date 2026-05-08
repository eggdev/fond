import { createDatabaseClient } from "@repo/database/client";
import {
  bootstrapLocalSetup,
  type BootstrapLocalSetupInput,
  type BootstrapLocalSetupResult,
} from "@repo/database/queries/bootstrap-local-setup";
import {
  loadSetupStatus,
  type SetupStatusPersistenceResult,
} from "@repo/database/queries/setup-status";

export type SetupBootstrapPersistenceInput = BootstrapLocalSetupInput;
export type SetupBootstrapPersistenceResult = BootstrapLocalSetupResult;
export type SetupStatusStoreResult = SetupStatusPersistenceResult;

export interface SetupStoreOptions {
  readonly connectionString?: string;
}

export interface SetupStore {
  readonly bootstrap: (
    input: SetupBootstrapPersistenceInput,
  ) => Promise<SetupBootstrapPersistenceResult>;
  readonly loadStatus: (input: {
    readonly userId: string;
    readonly householdId: string;
  }) => Promise<SetupStatusStoreResult>;
}

export const createPostgresSetupStore = (options: SetupStoreOptions = {}): SetupStore => ({
  bootstrap: async (input) => {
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
  loadStatus: async (input) => {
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
});
