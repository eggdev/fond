import { SqliteClient } from '@effect/sql-sqlite-bun';
import * as RuntimeDatabase from '@repo/sync/runtime/database.server';
import { migrateSync } from '@repo/sync/runtime/migrate.server';
import { WakeSqlite } from '@repo/sync/runtime/wake.server';
import { Database } from '@repo/sync/service/database';
import type { SqlDatabase } from '@repo/sync/service/database';
import { Effect, Layer } from 'effect';

type Migration = (db: SqlDatabase) => Effect.Effect<unknown, unknown>;

/**
 * A fresh in-memory SQLite database for one test, with the event log and each
 * package migration from `migrations` applied. Provides `SqliteClient`,
 * `Database` and `Wake` so tests can attach a second `WakeSqlite` over the
 * same database.
 */
export function DatabaseTest(...migrations: ReadonlyArray<Migration>) {
  const client = SqliteClient.layer({ filename: ':memory:' });
  const db = RuntimeDatabase.DatabaseFromSqlite.pipe(Layer.provideMerge(client));
  const migrated = Layer.effectDiscard(
    Effect.gen(function* () {
      const database = yield* Database;
      yield* migrateSync(database);
      for (const run of migrations) {
        yield* run(database);
      }
    }),
  ).pipe(Layer.provideMerge(db));
  return Layer.provideMerge(WakeSqlite, migrated);
}
