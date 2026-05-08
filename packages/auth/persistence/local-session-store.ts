import { createDatabaseClient } from "@repo/database/client";
import {
  findActiveLocalSession,
  type ActiveLocalSessionRow,
} from "@repo/database/queries/find-active-local-session";

export type PostgresLocalSessionRow = ActiveLocalSessionRow;

export interface PostgresLocalSessionStoreOptions {
  readonly connectionString?: string;
}

export interface PostgresLocalSessionStore {
  readonly findActiveSession: () => Promise<PostgresLocalSessionRow | undefined>;
}

export const createPostgresLocalSessionStore = (
  options: PostgresLocalSessionStoreOptions = {},
): PostgresLocalSessionStore => ({
  findActiveSession: async () => {
    const client = createDatabaseClient({
      connectionString: options.connectionString,
      maxConnections: 1,
    });
    try {
      return await findActiveLocalSession(client.db);
    } finally {
      await client.close();
    }
  },
});
