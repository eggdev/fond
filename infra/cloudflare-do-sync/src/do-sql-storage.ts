/**
 * Minimal, runtime-independent TypeScript interfaces for Cloudflare Workers
 * Durable Object SQLite storage, R2 buckets, Durable Object bindings, and
 * Workers Static Assets.
 *
 * Keeping these interfaces self-contained lets the adapter compile and run in
 * Bun, Node, or Cloudflare Workers without requiring `@cloudflare/workers-types`
 * as a runtime or workspace dependency.
 */

export type SqlStorageValue = ArrayBuffer | string | number | null;

export interface SqlStorageCursor<
  T extends Record<string, SqlStorageValue> = Record<string, SqlStorageValue>,
> {
  readonly columnNames: ReadonlyArray<string>;
  readonly rowsRead: number;
  readonly rowsWritten: number;
  toArray(): Array<T>;
  one(): T;
  raw<U extends ReadonlyArray<SqlStorageValue> = ReadonlyArray<SqlStorageValue>>(): IterableIterator<U>;
  [Symbol.iterator](): IterableIterator<T>;
}

export interface SqlStorage {
  readonly databaseSize?: number;
  exec<T extends Record<string, SqlStorageValue> = Record<string, SqlStorageValue>>(
    query: string,
    ...bindings: ReadonlyArray<unknown>
  ): SqlStorageCursor<T>;
}

export interface DurableObjectTransaction {
  rollback(): void;
}

export interface DurableObjectStorage {
  readonly sql: SqlStorage;
  transaction<T>(closure: (txn: DurableObjectTransaction) => Promise<T>): Promise<T>;
  transactionSync?<T>(closure: () => T): T;
}

export interface R2HttpMetadata {
  readonly contentType?: string;
  readonly cacheControl?: string;
}

export interface R2ObjectBody {
  readonly key: string;
  readonly size: number;
  readonly etag: string;
  readonly httpMetadata?: R2HttpMetadata;
  readonly body: ReadableStream<Uint8Array>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>;
}

export interface AssetsFetcher {
  fetch(request: Request | string, init?: RequestInit): Promise<Response>;
}

export interface DurableObjectIdLike {
  toString(): string;
  readonly name?: string;
}

export interface DurableObjectStubLike {
  readonly id: DurableObjectIdLike;
  fetch(request: Request | string, init?: RequestInit): Promise<Response>;
}

export interface DurableObjectNamespaceLike {
  idFromName(name: string): DurableObjectIdLike;
  get(id: DurableObjectIdLike): DurableObjectStubLike;
}

export interface WebSocketLike {
  send(message: string | ArrayBuffer | ArrayBufferView): void;
  close?(code?: number, reason?: string): void;
}

export interface DurableObjectStateLike {
  readonly id: DurableObjectIdLike;
  readonly storage: DurableObjectStorage;
  getWebSockets?(tag?: string): ReadonlyArray<WebSocketLike>;
  acceptWebSocket?(ws: WebSocketLike, tags?: ReadonlyArray<string>): void;
  blockConcurrencyWhile?<T>(callback: () => Promise<T>): Promise<T>;
}

const FORBIDDEN_TX_STATEMENT =
  /^(?:BEGIN(?:\s+(?:DEFERRED|IMMEDIATE|EXCLUSIVE))?(?:\s+TRANSACTION)?|COMMIT(?:\s+TRANSACTION)?|END(?:\s+TRANSACTION)?|ROLLBACK(?:\s+TRANSACTION|\s+TO(?:\s+SAVEPOINT)?\s+\S+)?|SAVEPOINT\s+\S+|RELEASE(?:\s+SAVEPOINT)?\s+\S+)(?:\s*;|\s*$)/iu;

/**
 * Strips leading SQL whitespace, `-- ...` line comments, and `/* ... *\/`
 * block comments so transaction-verb detection cannot be bypassed by comments.
 */
function stripLeadingSqlComments(input: string): string {
  let rest = input;
  while (true) {
    rest = rest.trimStart();
    if (rest.startsWith('--')) {
      const nl = rest.indexOf('\n');
      if (nl === -1) {
        return '';
      }
      rest = rest.slice(nl + 1);
      continue;
    }
    if (rest.startsWith('/*')) {
      const end = rest.indexOf('*/', 2);
      if (end === -1) {
        return '';
      }
      rest = rest.slice(end + 2);
      continue;
    }
    return rest;
  }
}

/**
 * Splits a SQL string into top-level statements separated by `;`, ignoring
 * semicolons inside single/double-quoted literals or comments.
 */
function splitTopLevelStatements(sql: string): ReadonlyArray<string> {
  const statements: Array<string> = [];
  let start = 0;
  let quote: "'" | '"' | null = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    const next = sql[i + 1];

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (quote !== null) {
      if (ch === quote) {
        if (next === quote) {
          i++;
        } else {
          quote = null;
        }
      }
      continue;
    }

    if (ch === '-' && next === '-') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === ';') {
      statements.push(sql.slice(start, i));
      start = i + 1;
    }
  }

  if (start < sql.length) {
    statements.push(sql.slice(start));
  }
  return statements;
}

/**
 * Returns `true` if `sql` contains a raw SQLite transaction control statement
 * (`BEGIN`, `COMMIT`, `END [TRANSACTION]`, `ROLLBACK`, `SAVEPOINT`, `RELEASE`),
 * which Cloudflare Durable Objects forbid inside `ctx.storage.sql.exec(...)`.
 */
export function isForbiddenTransactionSql(sql: string): boolean {
  for (const raw of splitTopLevelStatements(sql)) {
    const trimmed = stripLeadingSqlComments(raw).trim();
    if (trimmed.length === 0) {
      continue;
    }
    if (FORBIDDEN_TX_STATEMENT.test(trimmed)) {
      return true;
    }
  }
  return false;
}

export function assertNotForbiddenTransactionSql(sql: string): void {
  if (isForbiddenTransactionSql(sql)) {
    throw new Error(
      'SQLite transaction statements (BEGIN, COMMIT, ROLLBACK, SAVEPOINT, RELEASE) are forbidden in Durable Object storage.sql.exec; use storage.transaction() instead.',
    );
  }
}
