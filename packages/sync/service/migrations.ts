import { BunFileSystem } from '@effect/platform-bun';
import type { SqlDatabase } from '@repo/sync/service/database';
import { Effect, FileSystem } from 'effect';
import { Migrator, SqlClient } from 'effect/sql';

const runMigrator = Migrator.make({});
const sqlMigrationName = /^(\d+)_([a-z0-9][a-z0-9_-]*)\.sql$/u;

/** Splits a SQL migration file into executable SQL statements, stripping line comments. */
function splitSqlStatements(source: string): string[] {
  return source
    .split(/;\s*(?:\r?\n|$)/u)
    .map((chunk) => chunk.replaceAll(/--[^\n]*$/gmu, '').trim())
    .filter((chunk) => chunk.length > 0);
}

/**
 * Runs every `<NNNN>_<name>.sql` migration in `folder` using Effect's
 * `Migrator`, tracked per package in `__migrations_<name>`.
 */
export function migratePackage(db: SqlDatabase, name: string, folder: URL) {
  const dir = decodeURIComponent(folder.pathname);
  const loader: Migrator.Loader<FileSystem.FileSystem> = Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const exists = yield* fs.exists(dir);
    if (!exists) {
      return [];
    }
    const entries = yield* fs.readDirectory(dir);
    const matched = entries
      .flatMap((file) => {
        const parts = sqlMigrationName.exec(file);
        if (!parts?.[1] || !parts[2]) {
          return [];
        }
        return [{ id: Number(parts[1]), name: parts[2], file }];
      })
      .toSorted((left, right) => left.id - right.id);
    const loaded: Migrator.ResolvedMigration[] = [];
    for (const item of matched) {
      const content = yield* fs.readFileString(`${dir}/${item.file}`);
      const statements = splitSqlStatements(content);
      loaded.push([
        item.id,
        item.name,
        Effect.succeed(
          Effect.gen(function* () {
            const sql = yield* SqlClient.SqlClient;
            for (const statement of statements) {
              yield* sql.unsafe(statement);
            }
          }),
        ),
      ]);
    }
    return loaded;
  }).pipe(
    Effect.mapError(
      (cause) =>
        new Migrator.MigrationError({
          kind: 'ImportError',
          message: `Could not read migrations from ${dir}: ${String(cause)}`,
          cause,
        }),
    ),
  );
  return runMigrator({
    loader,
    table: `__migrations_${name}`,
  }).pipe(
    Effect.provideService(SqlClient.SqlClient, db),
    Effect.provide(BunFileSystem.layer),
    Effect.asVoid,
  );
}
