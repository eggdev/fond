import { SqliteClient } from '@effect/sql-sqlite-bun';
import { WakeSqlite } from '@repo/sync/runtime/wake.server';
import { Database } from '@repo/sync/service/database';
import { Effect, Layer } from 'effect';

/** Exposes the active `SqliteClient` as the `Database` service. */
export const DatabaseFromSqlite = Layer.effect(Database)(
  Effect.gen(function* () {
    return yield* SqliteClient.SqliteClient;
  }),
);

/**
 * SQLite in the process using `bun:sqlite` through `@effect/sql-sqlite-bun`,
 * for local development, tests and single-node production. WAL mode and a
 * 5-second busy timeout are enabled automatically.
 */
export function DatabaseSqlite(filename = ':memory:') {
  return Layer.merge(DatabaseFromSqlite, WakeSqlite).pipe(
    Layer.provide(SqliteClient.layer({ filename })),
  );
}
