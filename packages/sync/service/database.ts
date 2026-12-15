import { Context } from 'effect';
import type { SqlClient } from 'effect/sql';

/**
 * The authority database, backed directly by Effect's `SqlClient`.
 * Development, tests and single-node production share one SQLite driver,
 * and `withTransaction` + `afterCommit` run inside Effect SQL natively.
 */
export type SqlDatabase = SqlClient.SqlClient;

/** The authority database. The composition root of the server app selects the file path. */
export class Database extends Context.Service<Database, SqlDatabase>()('sync/Database') {}
