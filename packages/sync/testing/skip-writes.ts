import type { SqlDatabase } from '@repo/sync/service/database';
import { Effect } from 'effect';

/**
 * Makes SQLite skip each insert into `table`, using a BEFORE INSERT trigger
 * with `RAISE(IGNORE)`. The statement succeeds and `RETURNING` yields no row,
 * so a test can prove that a repo fails instead of returning its input.
 */
export function skipWrites(db: SqlDatabase, table: string) {
  return db
    .unsafe(
      `CREATE TRIGGER skip_${table} BEFORE INSERT ON ${table} BEGIN SELECT RAISE(IGNORE); END`,
    )
    .pipe(Effect.asVoid);
}
