import { describe, expect, test } from 'bun:test';

import { Database as ClutchDatabase } from '@repo/sync/service/database';
import { Deferred, Effect, Exit, Fiber, Layer } from 'effect';
import * as Reactivity from 'effect/reactivity/Reactivity';
import * as SqlClient from 'effect/sql/SqlClient';

import { isForbiddenTransactionSql } from '../src/do-sql-storage.ts';
import {
  DoSqliteClient,
  SyncDatabase,
  layerDatabaseFromDo,
  layerDoSqlite,
} from '../src/do-sqlite-client.ts';
import { FakeDurableObjectStorage } from './fake-do-storage.ts';

const CLUTCH_SYNC_MIGRATION_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS sync_jobs (
    id TEXT PRIMARY KEY,
    organization_id TEXT,
    name TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    run_at INTEGER NOT NULL,
    locked_until INTEGER,
    last_error TEXT,
    created_at INTEGER NOT NULL,
    finished_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS sync_counters (
    organization_id TEXT PRIMARY KEY,
    next_sync_id INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sync_events (
    organization_id TEXT NOT NULL,
    sync_id INTEGER NOT NULL,
    transaction_id TEXT,
    changes TEXT NOT NULL,
    groups TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, sync_id)
  )`,
  `CREATE TABLE IF NOT EXISTS sync_records (
    organization_id TEXT NOT NULL,
    model TEXT NOT NULL,
    record_id TEXT NOT NULL,
    groups TEXT NOT NULL,
    sync_id INTEGER NOT NULL,
    data TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (organization_id, model, record_id)
  )`,
  `CREATE TABLE IF NOT EXISTS sync_transactions (
    organization_id TEXT NOT NULL,
    transaction_id TEXT NOT NULL,
    sync_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, transaction_id)
  )`,
  `CREATE INDEX IF NOT EXISTS sync_jobs_due ON sync_jobs (status, run_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS sync_events_transaction ON sync_events (organization_id, transaction_id)`,
];

function applyClutchSyncSchema(sql: SqlClient.SqlClient) {
  return Effect.forEach(
    CLUTCH_SYNC_MIGRATION_STATEMENTS,
    (statement) => sql.unsafe(statement),
    { discard: true },
  );
}

describe('isForbiddenTransactionSql', () => {
  test('detects all Cloudflare DO forbidden SQL transaction verbs', () => {
    expect(isForbiddenTransactionSql('BEGIN')).toBe(true);
    expect(isForbiddenTransactionSql('BEGIN IMMEDIATE')).toBe(true);
    expect(isForbiddenTransactionSql('BEGIN EXCLUSIVE TRANSACTION;')).toBe(true);
    expect(isForbiddenTransactionSql('-- comment\nCOMMIT;')).toBe(true);
    expect(isForbiddenTransactionSql('/* block */ ROLLBACK')).toBe(true);
    expect(isForbiddenTransactionSql('SAVEPOINT sp_1')).toBe(true);
    expect(isForbiddenTransactionSql('RELEASE SAVEPOINT sp_1')).toBe(true);
    expect(isForbiddenTransactionSql('ROLLBACK TO SAVEPOINT sp_1')).toBe(true);
    expect(isForbiddenTransactionSql('SELECT 1; COMMIT')).toBe(true);

    // Safe SQL statements containing keywords inside strings or CASE ... END must pass
    expect(isForbiddenTransactionSql("SELECT 'BEGIN COMMIT ROLLBACK' AS text")).toBe(false);
    expect(
      isForbiddenTransactionSql('SELECT CASE WHEN 1 = 1 THEN 1 ELSE 0 END AS flag'),
    ).toBe(false);
    expect(
      isForbiddenTransactionSql('INSERT INTO sync_counters VALUES (?, ?) RETURNING next_sync_id'),
    ).toBe(false);
  });
});

describe('DoSqliteClient', () => {
  test('supports tagged templates, sql.in, sql.insert, sql.update, RETURNING, withoutTransforms, safe, reserve, and Clutch sync schema without forbidden SQL', async () => {
    const storage = new FakeDurableObjectStorage();
    try {
      const result = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const doClient = yield* DoSqliteClient;
          expect(sql.driver).toBe('sqlite-do');
          expect(sql.safe).toBe(sql);
          expect(doClient.storage).toBe(storage);

          yield* applyClutchSyncSchema(sql);

          // sql.insert + RETURNING
          const insertedCounter = yield* sql<{
            organization_id: string;
            next_sync_id: number;
          }>`
            INSERT INTO sync_counters ${sql.insert({
              organization_id: 'household-alpha',
              next_sync_id: 1,
            })}
            RETURNING organization_id, next_sync_id
          `;

          // sql.update + RETURNING
          const updatedCounter = yield* sql<{ next_sync_id: number }>`
            UPDATE sync_counters
            SET ${sql.update({ next_sync_id: 2 })}
            WHERE organization_id = ${'household-alpha'}
            RETURNING next_sync_id
          `;

          // Insert sync_events, sync_records, sync_transactions
          yield* sql`
            INSERT INTO sync_events ${sql.insert({
              organization_id: 'household-alpha',
              sync_id: 1,
              transaction_id: 'tx-001',
              changes: JSON.stringify([{ model: 'workout', id: 'w-1', action: 'upsert' }]),
              groups: JSON.stringify(['household-alpha']),
              created_at: 1_700_000_000,
            })}
          `;
          yield* sql`
            INSERT INTO sync_records ${sql.insert([
              {
                organization_id: 'household-alpha',
                model: 'workout',
                record_id: 'w-1',
                groups: JSON.stringify(['household-alpha']),
                sync_id: 1,
                data: JSON.stringify({ title: 'Back Squat 5x5' }),
                deleted: 0,
              },
              {
                organization_id: 'household-alpha',
                model: 'workout',
                record_id: 'w-2',
                groups: JSON.stringify(['household-alpha']),
                sync_id: 2,
                data: JSON.stringify({ title: 'Zone 2 Ride' }),
                deleted: 0,
              },
            ])}
          `;
          yield* sql`
            INSERT INTO sync_transactions ${sql.insert({
              organization_id: 'household-alpha',
              transaction_id: 'tx-001',
              sync_id: 1,
              created_at: 1_700_000_000,
            })}
          `;

          // sql.in(...)
          const filteredRecords = yield* sql<{ record_id: string }>`
            SELECT record_id FROM sync_records
            WHERE organization_id = ${'household-alpha'}
              AND ${sql.in('record_id', ['w-1', 'w-2'])}
            ORDER BY record_id ASC
          `;

          // withoutTransforms()
          const rawClient = sql.withoutTransforms();
          const txRows = yield* rawClient<{ sync_id: number }>`
            SELECT sync_id FROM sync_transactions WHERE transaction_id = ${'tx-001'}
          `;

          // reserve (scoped connection)
          const reservedRows = yield* Effect.scoped(
            Effect.flatMap(sql.reserve, (conn) =>
              conn.execute('SELECT COUNT(*) AS total FROM sync_records', [], undefined),
            ),
          );

          // batch
          const [counterBatch, recordBatch] = yield* sql.batch([
            sql<{ next_sync_id: number }>`SELECT next_sync_id FROM sync_counters`,
            sql<{ record_id: string }>`SELECT record_id FROM sync_records ORDER BY record_id ASC`,
          ]);

          return {
            insertedCounter,
            updatedCounter,
            filteredRecords,
            txRows,
            reservedRows,
            counterBatch,
            recordBatch,
          };
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(result.insertedCounter).toEqual([
        { organization_id: 'household-alpha', next_sync_id: 1 },
      ]);
      expect(result.updatedCounter).toEqual([{ next_sync_id: 2 }]);
      expect(result.filteredRecords).toEqual([{ record_id: 'w-1' }, { record_id: 'w-2' }]);
      expect(result.txRows).toEqual([{ sync_id: 1 }]);
      expect(result.reservedRows).toEqual([{ total: 2 }]);
      expect(result.counterBatch).toEqual([{ next_sync_id: 2 }]);
      expect(result.recordBatch).toEqual([{ record_id: 'w-1' }, { record_id: 'w-2' }]);

      // Prove ZERO forbidden transaction SQL strings ever reached storage.sql.exec
      expect(storage.executedSql.length).toBeGreaterThan(0);
      expect(storage.executedSql.some(isForbiddenTransactionSql)).toBe(false);
    } finally {
      storage.close();
    }
  });

  test('commits withTransaction atomically and runs afterCommit strictly AFTER commit', async () => {
    const storage = new FakeDurableObjectStorage();
    const timeline: Array<string> = [];

    try {
      const committedRows = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* applyClutchSyncSchema(sql);

          yield* sql.withTransaction(
            Effect.gen(function* () {
              timeline.push(`inside-tx:inTransaction=${storage.isInTransaction}`);
              yield* sql`
                INSERT INTO sync_counters (organization_id, next_sync_id)
                VALUES (${'hh-1'}, ${10})
              `;
              yield* sql.afterCommit(
                Effect.gen(function* () {
                  // Must run AFTER storage.transaction resolved and semaphore released!
                  timeline.push(
                    `after-commit-1:inTransaction=${storage.isInTransaction}:commits=${storage.commitCount}`,
                  );
                  const rows = yield* sql<{ next_sync_id: number }>`
                    SELECT next_sync_id FROM sync_counters WHERE organization_id = ${'hh-1'}
                  `;
                  timeline.push(`after-commit-query:${rows[0]?.next_sync_id}`);
                }).pipe(Effect.orDie),
              );
              yield* sql.afterCommit(
                Effect.sync(() => {
                  timeline.push('after-commit-2');
                }),
              );
              timeline.push('tx-body-end');
            }),
          );

          return yield* sql<{ organization_id: string; next_sync_id: number }>`
            SELECT organization_id, next_sync_id FROM sync_counters
          `;
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(committedRows).toEqual([{ organization_id: 'hh-1', next_sync_id: 10 }]);
      expect(storage.transactionCount).toBe(1);
      expect(storage.commitCount).toBe(1);
      expect(storage.rollbackCount).toBe(0);
      expect(storage.executedSql.some(isForbiddenTransactionSql)).toBe(false);
      expect(timeline).toEqual([
        'inside-tx:inTransaction=true',
        'tx-body-end',
        'after-commit-1:inTransaction=false:commits=1',
        'after-commit-query:10',
        'after-commit-2',
      ]);
    } finally {
      storage.close();
    }
  });

  test('rolls back ALL writes atomically on Effect failure or defect and NEVER fires afterCommit', async () => {
    const storage = new FakeDurableObjectStorage();
    const afterCommitCalls: Array<string> = [];

    try {
      const outcome = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* applyClutchSyncSchema(sql);

          // 1) Typed failure inside withTransaction
          const failedExit = yield* Effect.exit(
            sql.withTransaction(
              Effect.gen(function* () {
                yield* sql`
                  INSERT INTO sync_counters (organization_id, next_sync_id)
                  VALUES (${'hh-fail'}, ${1})
                `;
                yield* sql`
                  INSERT INTO sync_events (organization_id, sync_id, transaction_id, changes, groups, created_at)
                  VALUES (${'hh-fail'}, ${1}, ${'tx-fail'}, ${'[]'}, ${'[]'}, ${1})
                `;
                yield* sql.afterCommit(
                  Effect.sync(() => {
                    afterCommitCalls.push('should-not-run-on-fail');
                  }),
                );
                return yield* Effect.fail('boom-typed-error' as const);
              }),
            ),
          );

          // 2) Defect inside withTransaction
          const defectExit = yield* Effect.exit(
            sql.withTransaction(
              Effect.gen(function* () {
                yield* sql`
                  INSERT INTO sync_counters (organization_id, next_sync_id)
                  VALUES (${'hh-die'}, ${2})
                `;
                yield* sql.afterCommit(
                  Effect.sync(() => {
                    afterCommitCalls.push('should-not-run-on-die');
                  }),
                );
                return yield* Effect.die(new Error('unexpected-defect'));
              }),
            ),
          );

          const remainingCounters = yield* sql`SELECT * FROM sync_counters`;
          const remainingEvents = yield* sql`SELECT * FROM sync_events`;
          return { failedExit, defectExit, remainingCounters, remainingEvents };
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(Exit.isFailure(outcome.failedExit)).toBe(true);
      expect(Exit.isFailure(outcome.defectExit)).toBe(true);
      expect(outcome.remainingCounters).toEqual([]);
      expect(outcome.remainingEvents).toEqual([]);
      expect(afterCommitCalls).toEqual([]);
      expect(storage.transactionCount).toBe(2);
      expect(storage.commitCount).toBe(0);
      expect(storage.rollbackCount).toBe(2);
      expect(storage.executedSql.some(isForbiddenTransactionSql)).toBe(false);
    } finally {
      storage.close();
    }
  });

  test('nested withTransaction joins the outer DO transaction cleanly without emitting SAVEPOINT', async () => {
    const storage = new FakeDurableObjectStorage();
    const order: Array<string> = [];

    try {
      const rows = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* applyClutchSyncSchema(sql);

          yield* sql.withTransaction(
            Effect.gen(function* () {
              yield* sql`
                INSERT INTO sync_counters (organization_id, next_sync_id)
                VALUES (${'outer'}, ${1})
              `;
              yield* sql.afterCommit(
                Effect.sync(() => {
                  order.push('outer-after-commit');
                }),
              );

              yield* sql.withTransaction(
                Effect.gen(function* () {
                  yield* sql`
                    INSERT INTO sync_counters (organization_id, next_sync_id)
                    VALUES (${'inner'}, ${2})
                  `;
                  yield* sql.afterCommit(
                    Effect.sync(() => {
                      order.push('inner-after-commit');
                    }),
                  );
                }),
              );

              // Inner afterCommit must NOT have fired before outer commits
              order.push('still-inside-outer');
            }),
          );

          return yield* sql<{ organization_id: string; next_sync_id: number }>`
            SELECT organization_id, next_sync_id FROM sync_counters ORDER BY next_sync_id ASC
          `;
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(rows).toEqual([
        { organization_id: 'outer', next_sync_id: 1 },
        { organization_id: 'inner', next_sync_id: 2 },
      ]);
      expect(order).toEqual(['still-inside-outer', 'outer-after-commit', 'inner-after-commit']);
      // Exactly ONE storage.transaction() opened; nested joined it without SAVEPOINT
      expect(storage.transactionCount).toBe(1);
      expect(storage.commitCount).toBe(1);
      expect(storage.executedSql.some(isForbiddenTransactionSql)).toBe(false);
    } finally {
      storage.close();
    }
  });

  test('defers Reactivity invalidation until commit and discards it on rollback', async () => {
    const storage = new FakeDurableObjectStorage();
    const invalidated: Array<string> = [];

    try {
      await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const reactivity = yield* Reactivity.Reactivity;
          yield* applyClutchSyncSchema(sql);

          const unregister = reactivity.registerUnsafe(['sync_records'], () => {
            invalidated.push(`invalidated:inTx=${storage.isInTransaction}`);
          });

          try {
            // Rolled-back transaction must NOT invalidate
            yield* Effect.exit(
              sql.withTransaction(
                Effect.gen(function* () {
                  yield* sql`
                    INSERT INTO sync_counters (organization_id, next_sync_id)
                    VALUES (${'rb'}, ${1})
                  `;
                  yield* Reactivity.invalidate(['sync_records']);
                  return yield* Effect.fail('abort');
                }),
              ),
            );
            expect(invalidated).toEqual([]);

            // Committed transaction invalidates strictly after commit
            yield* sql.withTransaction(
              Effect.gen(function* () {
                yield* sql`
                  INSERT INTO sync_counters (organization_id, next_sync_id)
                  VALUES (${'ok'}, ${2})
                `;
                yield* Reactivity.invalidate(['sync_records']);
                expect(invalidated).toEqual([]);
              }),
            );
          } finally {
            unregister();
          }
        }).pipe(
          Effect.provide(Layer.merge(layerDoSqlite(storage), Reactivity.layer)),
        ),
      );

      expect(invalidated).toEqual(['invalidated:inTx=false']);
    } finally {
      storage.close();
    }
  });

  test('serializes concurrent withTransaction fibers safely and classifies SQLite errors', async () => {
    const storage = new FakeDurableObjectStorage();

    try {
      const outcome = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* applyClutchSyncSchema(sql);

          const enteredFirst = yield* Deferred.make<void>();
          const releaseFirst = yield* Deferred.make<void>();
          const events: Array<string> = [];

          const fiber1 = yield* Effect.forkChild(
            sql.withTransaction(
              Effect.gen(function* () {
                events.push('tx1:start');
                yield* Deferred.succeed(enteredFirst, undefined);
                yield* Deferred.await(releaseFirst);
                yield* sql`
                  INSERT INTO sync_counters (organization_id, next_sync_id)
                  VALUES (${'hh-concurrent'}, ${1})
                `;
                events.push('tx1:end');
              }),
            ),
          );

          yield* Deferred.await(enteredFirst);

          const fiber2 = yield* Effect.forkChild(
            sql.withTransaction(
              Effect.gen(function* () {
                events.push('tx2:start');
                yield* sql`
                  UPDATE sync_counters SET next_sync_id = next_sync_id + 1
                  WHERE organization_id = ${'hh-concurrent'}
                `;
                events.push('tx2:end');
              }),
            ),
          );

          yield* Deferred.succeed(releaseFirst, undefined);
          yield* Fiber.join(fiber1);
          yield* Fiber.join(fiber2);

          // Unique constraint violation classification
          const uniqueErr = yield* Effect.flip(
            sql`
              INSERT INTO sync_counters (organization_id, next_sync_id)
              VALUES (${'hh-concurrent'}, ${99})
            `,
          );

          // Guard blocks raw BEGIN via sql.unsafe
          const forbiddenErr = yield* Effect.flip(sql.unsafe('BEGIN IMMEDIATE'));

          const finalRow = yield* sql<{ next_sync_id: number }>`
            SELECT next_sync_id FROM sync_counters WHERE organization_id = ${'hh-concurrent'}
          `;

          return { events, uniqueErr, forbiddenErr, finalRow };
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(outcome.events).toEqual(['tx1:start', 'tx1:end', 'tx2:start', 'tx2:end']);
      expect(outcome.finalRow).toEqual([{ next_sync_id: 2 }]);
      expect(outcome.uniqueErr._tag).toBe('SqlError');
      expect(['UniqueViolation', 'ConstraintError']).toContain(outcome.uniqueErr.reason._tag);
      expect(outcome.forbiddenErr._tag).toBe('SqlError');
      expect(outcome.forbiddenErr.reason._tag).toBe('SqlSyntaxError');
    } finally {
      storage.close();
    }
  });

  test('maintains complete tenant data isolation across two household DO instances and plugs into Clutch Database tag', async () => {
    const householdA = new FakeDurableObjectStorage();
    const householdB = new FakeDurableObjectStorage();

    try {
      const writeAndRead = (orgId: string, recordId: string) =>
        Effect.gen(function* () {
          const db = yield* ClutchDatabase;
          yield* applyClutchSyncSchema(db);
          yield* db.withTransaction(
            db`
              INSERT INTO sync_records (organization_id, model, record_id, groups, sync_id, data, deleted)
              VALUES (${orgId}, ${'workout'}, ${recordId}, ${JSON.stringify([orgId])}, ${1}, ${'{"ok":true}'}, ${0})
            `,
          );
          return yield* db<{ organization_id: string; record_id: string }>`
            SELECT organization_id, record_id FROM sync_records
          `;
        });

      const rowsA = await Effect.runPromise(
        writeAndRead('household-a', 'rec-a').pipe(
          Effect.provide(layerDatabaseFromDo(householdA, ClutchDatabase)),
        ),
      );
      const rowsB = await Effect.runPromise(
        writeAndRead('household-b', 'rec-b').pipe(
          Effect.provide(layerDatabaseFromDo(householdB, ClutchDatabase)),
        ),
      );

      expect(rowsA).toEqual([{ organization_id: 'household-a', record_id: 'rec-a' }]);
      expect(rowsB).toEqual([{ organization_id: 'household-b', record_id: 'rec-b' }]);

      // Also verify standalone SyncDatabase overload works without importing @repo/sync
      const standaloneRows = await Effect.runPromise(
        Effect.gen(function* () {
          const db = yield* SyncDatabase;
          return yield* db<{ record_id: string }>`SELECT record_id FROM sync_records`;
        }).pipe(Effect.provide(layerDatabaseFromDo(householdA))),
      );
      expect(standaloneRows).toEqual([{ record_id: 'rec-a' }]);
    } finally {
      householdA.close();
      householdB.close();
    }
  });

  test('rolls back writes, discards afterCommit, and releases semaphore when a transaction fiber is interrupted', async () => {
    const storage = new FakeDurableObjectStorage();
    const afterCommitCalls: Array<string> = [];

    try {
      const rowsAfter = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* applyClutchSyncSchema(sql);

          const started = yield* Deferred.make<void>();
          const fiber = yield* Effect.forkChild(
            sql.withTransaction(
              Effect.gen(function* () {
                yield* sql`
                  INSERT INTO sync_counters (organization_id, next_sync_id)
                  VALUES (${'interrupted-hh'}, ${1})
                `;
                yield* sql.afterCommit(
                  Effect.sync(() => {
                    afterCommitCalls.push('must-not-run');
                  }),
                );
                yield* Deferred.succeed(started, undefined);
                return yield* Effect.never;
              }),
            ),
          );

          yield* Deferred.await(started);
          yield* Fiber.interrupt(fiber);

          // Semaphore must be released cleanly so a subsequent transaction commits normally
          yield* sql.withTransaction(
            sql`
              INSERT INTO sync_counters (organization_id, next_sync_id)
              VALUES (${'recovered-hh'}, ${42})
            `,
          );

          return yield* sql<{ organization_id: string; next_sync_id: number }>`
            SELECT organization_id, next_sync_id FROM sync_counters
          `;
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(rowsAfter).toEqual([{ organization_id: 'recovered-hh', next_sync_id: 42 }]);
      expect(afterCommitCalls).toEqual([]);
      expect(storage.rollbackCount).toBe(1);
      expect(storage.commitCount).toBe(1);
    } finally {
      storage.close();
    }
  });

  test('rejects queries from a detached fiber that outlives its enclosing transaction', async () => {
    const storage = new FakeDurableObjectStorage();

    try {
      const staleError = await Effect.runPromise(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* applyClutchSyncSchema(sql);

          const gate = yield* Deferred.make<void>();
          let detached!: Fiber.Fiber<unknown, unknown>;

          yield* sql.withTransaction(
            Effect.gen(function* () {
              detached = yield* Effect.forkDetach(
                Deferred.await(gate).pipe(Effect.andThen(sql`SELECT 1 AS n`)),
              );
              yield* sql`
                INSERT INTO sync_counters (organization_id, next_sync_id)
                VALUES (${'hh-ended'}, ${1})
              `;
            }),
          );

          yield* Deferred.succeed(gate, undefined);
          return yield* Effect.flip(Fiber.join(detached));
        }).pipe(Effect.provide(layerDoSqlite(storage))),
      );

      expect(String(staleError)).toContain('transaction has already ended');
    } finally {
      storage.close();
    }
  });
});
