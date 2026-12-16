import { Database } from 'bun:sqlite';

import { assertNotForbiddenTransactionSql } from '../src/do-sql-storage.ts';
import type {
  DurableObjectStorage,
  DurableObjectTransaction,
  SqlStorage,
  SqlStorageCursor,
  SqlStorageValue,
} from '../src/do-sql-storage.ts';

function toSqlValue(value: unknown): SqlStorageValue {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return value;
  }
  if (ArrayBuffer.isView(value)) {
    return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer;
  }
  if (typeof value === 'bigint') {
    return Number(value);
  }
  return String(value);
}

/**
 * Strict `bun:sqlite`-backed fake of Cloudflare Durable Object storage.
 *
 * Faithfully mirrors Cloudflare Workers runtime behavior:
 * - Throws immediately if ANY raw `BEGIN`, `COMMIT`, `END`, `ROLLBACK`,
 *   `SAVEPOINT`, or `RELEASE` SQL statement is sent to `storage.sql.exec(...)`.
 * - Implements real atomic SQLite transactions via `storage.transaction(...)`
 *   using internal `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK` outside `sql.exec`.
 */
export class FakeDurableObjectStorage implements DurableObjectStorage {
  readonly db: Database;
  readonly executedSql: Array<string> = [];
  readonly sql: SqlStorage;

  transactionCount = 0;
  commitCount = 0;
  rollbackCount = 0;
  private inTransaction = false;
  private gate: Promise<void> = Promise.resolve();

  constructor() {
    this.db = new Database(':memory:');
    this.db.run('PRAGMA foreign_keys = ON;');

    this.sql = {
      exec: <T extends Record<string, SqlStorageValue> = Record<string, SqlStorageValue>>(
        query: string,
        ...bindings: ReadonlyArray<unknown>
      ): SqlStorageCursor<T> => {
        this.executedSql.push(query);
        assertNotForbiddenTransactionSql(query);

        const stmt = this.db.query(query);
        const rows = (stmt.all(...(bindings as Array<any>)) ?? []) as Array<T>;

        let columnNames: ReadonlyArray<string> = [];
        try {
          columnNames = stmt.columnNames;
        } catch {
          columnNames = rows.length > 0 ? Object.keys(rows[0]!) : [];
        }
        if (columnNames.length === 0 && rows.length > 0) {
          columnNames = Object.keys(rows[0]!);
        }

        const rowsRead = rows.length;
        const rowsWritten = (this.db.query('SELECT changes() AS c').get() as { c: number } | null)?.c ?? 0;

        const cursor: SqlStorageCursor<T> = {
          columnNames,
          rowsRead,
          rowsWritten,
          toArray: () => rows.slice(),
          one: () => {
            if (rows.length !== 1) {
              throw new Error(`Expected exactly 1 row from cursor.one(), got ${rows.length}`);
            }
            return rows[0]!;
          },
          raw: <U extends ReadonlyArray<SqlStorageValue> = ReadonlyArray<SqlStorageValue>>() => {
            const values = rows.map(
              (row) =>
                columnNames.map((col) =>
                  toSqlValue((row as Record<string, unknown>)[col]),
                ) as unknown as U,
            );
            return values[Symbol.iterator]();
          },
          [Symbol.iterator]: () => rows.slice()[Symbol.iterator](),
        };

        return cursor;
      },
    };
  }

  get isInTransaction(): boolean {
    return this.inTransaction;
  }

  async transaction<T>(closure: (txn: DurableObjectTransaction) => Promise<T>): Promise<T> {
    if (this.inTransaction) {
      throw new Error(
        'Re-entrant storage.transaction() detected; nested Effect transactions must join the outer DO transaction.',
      );
    }

    const previousGate = this.gate;
    let releaseGate: (() => void) | undefined;
    this.gate = new Promise<void>((resolve) => {
      releaseGate = resolve;
    });

    await previousGate;
    this.transactionCount += 1;
    this.inTransaction = true;
    this.db.run('BEGIN IMMEDIATE');

    let rolledBack = false;
    const txn: DurableObjectTransaction = {
      rollback: () => {
        if (!rolledBack && this.db.inTransaction) {
          this.db.run('ROLLBACK');
          rolledBack = true;
        }
      },
    };

    try {
      const result = await closure(txn);
      if (rolledBack) {
        this.rollbackCount += 1;
      } else {
        if (this.db.inTransaction) {
          this.db.run('COMMIT');
        }
        this.commitCount += 1;
      }
      return result;
    } catch (error) {
      if (!rolledBack && this.db.inTransaction) {
        this.db.run('ROLLBACK');
        rolledBack = true;
      }
      this.rollbackCount += 1;
      throw error;
    } finally {
      this.inTransaction = false;
      releaseGate?.();
    }
  }

  close(): void {
    this.db.close();
  }
}
