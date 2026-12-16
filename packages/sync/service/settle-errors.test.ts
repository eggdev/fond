import { expect, test } from 'bun:test';

import { Database } from '@repo/sync/service/database';
import * as Settle from '@repo/sync/service/settle';
import { DatabaseTest } from '@repo/sync/testing/database';
import { Effect } from 'effect';

for (const code of ['SQLITE_BUSY', 'SQLITE_BUSY_SNAPSHOT', 'SQLITE_LOCKED']) {
  test(`SQLite: a failure with the code ${code} passes`, () => {
    const error = Object.assign(new Error('database is locked'), { code });
    expect(Settle.passingFailure(error)).toBe(true);
  });
}

test('SQLite: a real constraint failure from the driver does not pass', async () => {
  const failure = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      return yield* db
        .withTransaction(
          db`INSERT INTO sync_counters (organization_id, next_sync_id) VALUES ('org-1', 1)`.pipe(
            Effect.andThen(
              db`INSERT INTO sync_counters (organization_id, next_sync_id) VALUES ('org-1', 2)`,
            ),
          ),
        )
        .pipe(Effect.flip);
    }).pipe(Effect.provide(DatabaseTest())),
  );
  expect(Settle.passingFailure(failure)).toBe(false);
});
