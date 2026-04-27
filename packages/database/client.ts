import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@repo/database/schema";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DatabaseClientOptions {
  /** Explicit connection string. Falls back to DATABASE_URL env var. */
  readonly connectionString?: string;
  /** Maximum connections in the pool. Defaults to 10. */
  readonly maxConnections?: number;
  /** Idle timeout in seconds. Defaults to 20. */
  readonly idleTimeout?: number;
  /** Connect timeout in seconds. Defaults to 10. */
  readonly connectTimeout?: number;
}

export interface DatabaseClient {
  /** Drizzle query builder bound to the Fond schema. */
  readonly db: ReturnType<typeof drizzle<typeof schema>>;
  /** Gracefully close all connections. */
  readonly close: () => Promise<void>;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Create a Drizzle database client.
 *
 * Does **not** connect during module import — callers must invoke this
 * function explicitly. Fails fast with a clear error when no connection
 * string is available.
 */
export function createDatabaseClient(options: DatabaseClientOptions = {}): DatabaseClient {
  const connectionString = options.connectionString ?? process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "Database connection string is required. Provide `connectionString` in options or set the DATABASE_URL environment variable.",
    );
  }

  const sql = postgres(connectionString, {
    max: options.maxConnections ?? 10,
    idle_timeout: options.idleTimeout ?? 20,
    connect_timeout: options.connectTimeout ?? 10,
  });

  const db = drizzle(sql, { schema });

  return {
    db,
    close: () => sql.end(),
  };
}
