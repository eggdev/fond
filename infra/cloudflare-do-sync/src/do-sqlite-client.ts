/**
 * Effect 4 `SqlClient` adapter for Cloudflare Durable Objects SQLite storage.
 *
 * Cloudflare Durable Objects forbid raw SQL transaction control statements
 * (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `RELEASE`) inside
 * `ctx.storage.sql.exec(...)` and require using `ctx.storage.transaction(...)`.
 *
 * This adapter:
 * - Never emits raw transaction SQL to `storage.sql.exec`.
 * - Serializes top-level operations and transactions through a single-writer
 *   `Semaphore.make(1)` and delegates `withTransaction` directly to
 *   `storage.transaction(async (txn) => ...)`.
 * - Joins active outer transactions when `withTransaction` is nested (because
 *   Durable Objects also forbid `SAVEPOINT`). Note: if a caller catches an
 *   error from a nested `withTransaction`, nested `afterCommit` callbacks are
 *   discarded, while SQL writes roll back atomically only at the outermost
 *   `storage.transaction` boundary.
 * - Buffers `afterCommit` callbacks (and deferred `Reactivity` invalidations)
 *   per transaction level, running them strictly after `storage.transaction`
 *   resolves and the semaphore permit is released, and discarding them on
 *   typed failures, defects, or interruption.
 */

import { Context, Effect, Exit, Layer, Semaphore, Stream } from 'effect';
import type { Fiber } from 'effect';
import type { ReadonlyRecord } from 'effect/Record';
import * as Reactivity from 'effect/reactivity/Reactivity';
import * as SqlClient from 'effect/sql/SqlClient';
import type * as SqlConnection from 'effect/sql/SqlConnection';
import {
  AuthenticationError,
  AuthorizationError,
  ConstraintError,
  LockTimeoutError,
  SqlError,
  SqlSyntaxError,
  UniqueViolation,
  UnknownError,
  classifySqliteError,
} from 'effect/sql/SqlError';
import type { SqlErrorReason } from 'effect/sql/SqlError';
import * as Statement from 'effect/sql/Statement';

import { isForbiddenTransactionSql } from './do-sql-storage.ts';
import type { DurableObjectStorage } from './do-sql-storage.ts';

const ATTR_DB_SYSTEM_NAME = 'db.system.name';
const ROLLBACK_SENTINEL = Symbol('DoSqliteTransactionRollback');

export const DoSqliteClientTypeId = '~cloudflare-do-sync/DoSqliteClient' as const;
export type DoSqliteClientTypeId = typeof DoSqliteClientTypeId;

export interface DoSqliteClientOptions {
  readonly transformQueryNames?: ((str: string) => string) | undefined;
  readonly transformResultNames?: ((str: string) => string) | undefined;
  readonly spanAttributes?: ReadonlyRecord<string, unknown> | undefined;
  /**
   * When `true` (default), refuses raw `BEGIN`/`COMMIT`/`ROLLBACK`/`SAVEPOINT`
   * statements before reaching `storage.sql.exec`.
   */
  readonly guardForbiddenTransactionSql?: boolean | undefined;
}

export interface DoSqliteClientService extends SqlClient.SqlClient {
  readonly [DoSqliteClientTypeId]: DoSqliteClientTypeId;
  readonly storage: DurableObjectStorage;
  readonly options: DoSqliteClientOptions;
}

export class DoSqliteClient extends Context.Service<DoSqliteClient, DoSqliteClientService>()(
  'cloudflare-do-sync/DoSqliteClient',
) {}

/**
 * Standalone service tag sharing Clutch's runtime key (`'sync/Database'`).
 * Callers integrating directly with `@repo/sync/service/database` can also pass
 * Clutch's `Database` tag to `layerDatabaseFromDo(storage, Database)` for full
 * nominal TypeScript compatibility without coupling this package to `@repo/sync`.
 */
export class SyncDatabase extends Context.Service<SyncDatabase, SqlClient.SqlClient>()(
  'sync/Database',
) {}

interface AfterCommitBuffer {
  readonly callbacks: Array<Effect.Effect<void, never, never>>;
  readonly parent: AfterCommitBuffer | undefined;
  open: boolean;
}

let doClientIdCounter = 0;

function hasEnded(buffer: AfterCommitBuffer | undefined): boolean {
  for (let current = buffer; current !== undefined; current = current.parent) {
    if (!current.open) {
      return true;
    }
  }
  return false;
}

const transactionEnded = Effect.suspend(() =>
  Effect.fail(
    new SqlError({
      reason: new UnknownError({
        cause: undefined,
        message: 'SqlClient: the transaction has already ended',
      }),
    }),
  ),
);

function normalizeBinding(value: unknown): unknown {
  if (value === undefined) {
    return null;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return value;
}

function normalizeBindings(params: ReadonlyArray<unknown>): Array<unknown> {
  if (params.length === 0) {
    return [];
  }
  const normalized = new Array<unknown>(params.length);
  for (let i = 0; i < params.length; i++) {
    normalized[i] = normalizeBinding(params[i]);
  }
  return normalized;
}

function extractUniqueConstraint(message: string): string {
  const prefix = 'UNIQUE constraint failed:';
  const index = message.indexOf(prefix);
  if (index === -1) {
    return 'unknown';
  }
  const rest = message.slice(index + prefix.length).trim();
  const colonIdx = rest.indexOf(':');
  const candidate = (colonIdx === -1 ? rest : rest.slice(0, colonIdx)).trim();
  return candidate.length > 0 ? candidate : 'unknown';
}

/**
 * Classifies SQLite errors from both `bun:sqlite` (which populate `.code` /
 * `.errno`) and Cloudflare Durable Object SQLite (which often surface SQLite
 * codes only in `Error.message`).
 */
export function classifyDoSqliteError(
  cause: unknown,
  message: string,
  operation: string,
): SqlErrorReason {
  const base = classifySqliteError(cause, { message, operation });
  if (base._tag !== 'UnknownError') {
    return base;
  }

  const rawMessage =
    cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : '';
  if (rawMessage.length === 0) {
    return base;
  }

  const props = { cause, message, operation };
  if (/SQLITE_CONSTRAINT_UNIQUE|UNIQUE constraint failed:/iu.test(rawMessage)) {
    return new UniqueViolation({
      ...props,
      constraint: extractUniqueConstraint(rawMessage),
    });
  }
  if (/SQLITE_CONSTRAINT|constraint failed/iu.test(rawMessage)) {
    return new ConstraintError(props);
  }
  if (/syntax error|incomplete input/iu.test(rawMessage)) {
    return new SqlSyntaxError(props);
  }
  if (/SQLITE_BUSY|SQLITE_LOCKED|database is locked/iu.test(rawMessage)) {
    return new LockTimeoutError(props);
  }
  if (/SQLITE_AUTH/iu.test(rawMessage)) {
    return new AuthenticationError(props);
  }
  if (/SQLITE_PERM/iu.test(rawMessage)) {
    return new AuthorizationError(props);
  }
  return base;
}

function makeDoConnection(
  storage: DurableObjectStorage,
  guardForbidden: boolean,
): SqlConnection.Connection {
  const checkForbidden = (sql: string, operation: string): Effect.Effect<void, SqlError> => {
    if (guardForbidden && isForbiddenTransactionSql(sql)) {
      const error = new Error(
        'SQLite transaction statements (BEGIN, COMMIT, ROLLBACK, SAVEPOINT, RELEASE) are forbidden in Durable Object storage.sql.exec; use sql.withTransaction() instead.',
      );
      return Effect.fail(
        new SqlError({
          reason: new SqlSyntaxError({
            cause: error,
            message: error.message,
            operation,
          }),
        }),
      );
    }
    return Effect.void;
  };

  const runRows = (
    sql: string,
    params: ReadonlyArray<unknown>,
  ): Effect.Effect<ReadonlyArray<any>, SqlError> =>
    Effect.andThen(
      checkForbidden(sql, 'execute'),
      Effect.try({
        try: () => storage.sql.exec(sql, ...normalizeBindings(params)).toArray(),
        catch: (cause) =>
          new SqlError({
            reason: classifyDoSqliteError(cause, 'Failed to execute statement', 'execute'),
          }),
      }),
    );

  const runValues = (
    sql: string,
    params: ReadonlyArray<unknown>,
  ): Effect.Effect<ReadonlyArray<ReadonlyArray<unknown>>, SqlError> =>
    Effect.andThen(
      checkForbidden(sql, 'executeValues'),
      Effect.try({
        try: () => Array.from(storage.sql.exec(sql, ...normalizeBindings(params)).raw()),
        catch: (cause) =>
          new SqlError({
            reason: classifyDoSqliteError(cause, 'Failed to execute statement', 'executeValues'),
          }),
      }),
    );

  const connection: SqlConnection.Connection = {
    execute(sql, params, transformRows) {
      return transformRows ? Effect.map(runRows(sql, params), transformRows) : runRows(sql, params);
    },
    executeRaw(sql, params) {
      return runRows(sql, params);
    },
    executeUnprepared(sql, params, transformRows) {
      return this.execute(sql, params, transformRows);
    },
    executeValues(sql, params) {
      return runValues(sql, params);
    },
    executeValuesUnprepared(sql, params) {
      return runValues(sql, params);
    },
    executeStream(sql, params, transformRows) {
      return Stream.fromEffect(this.execute(sql, params, transformRows)).pipe(
        Stream.flatMap((rows) => Stream.fromIterable(rows)),
      );
    },
  };

  return connection;
}

function makeGuardedConnection(
  base: SqlConnection.Connection,
  buffer: AfterCommitBuffer,
): SqlConnection.Connection {
  const guard = <A, E>(effect: () => Effect.Effect<A, E | SqlError>): Effect.Effect<A, E | SqlError> =>
    Effect.suspend(() => (hasEnded(buffer) ? transactionEnded : effect()));

  return {
    execute(sql, params, transformRows) {
      return guard(() => base.execute(sql, params, transformRows));
    },
    executeRaw(sql, params) {
      return guard(() => base.executeRaw(sql, params));
    },
    executeUnprepared(sql, params, transformRows) {
      return guard(() => base.executeUnprepared(sql, params, transformRows));
    },
    executeValues(sql, params) {
      return guard(() => base.executeValues(sql, params));
    },
    executeValuesUnprepared(sql, params) {
      return guard(() => base.executeValuesUnprepared(sql, params));
    },
    executeStream(sql, params, transformRows) {
      return Stream.unwrap(
        Effect.sync(() =>
          hasEnded(buffer)
            ? Stream.fromEffect(transactionEnded)
            : base.executeStream(sql, params, transformRows),
        ),
      );
    },
  };
}

function runInsideDoTransaction<A, E>(
  storage: DurableObjectStorage,
  txEffect: Effect.Effect<A, E, never>,
  onBodyDone: () => void,
): Effect.Effect<A, E | SqlError> {
  return Effect.callback<A, E | SqlError>((resume) => {
    let effectExit: Exit.Exit<A, E> | undefined;
    let childFiber: Fiber.Fiber<A, E> | undefined;
    let interrupted = false;
    let settled = false;
    let resolveSettled: (() => void) | undefined;
    const settledPromise = new Promise<void>((resolve) => {
      resolveSettled = resolve;
    });

    const markSettled = () => {
      if (!settled) {
        settled = true;
        resolveSettled?.();
      }
    };

    storage
      .transaction(async (txn) => {
        if (interrupted) {
          effectExit = Exit.interrupt();
          onBodyDone();
          try {
            txn?.rollback?.();
          } catch {
            // Throwing ROLLBACK_SENTINEL also triggers atomic rollback.
          }
          throw ROLLBACK_SENTINEL;
        }
        const fiber = Effect.runFork(txEffect);
        childFiber = fiber;
        if (interrupted) {
          fiber.interruptUnsafe();
        }
        const exit = await new Promise<Exit.Exit<A, E>>((resolve) => {
          fiber.addObserver((e) => resolve(e));
        });
        effectExit = exit;
        onBodyDone();
        if (Exit.isFailure(exit)) {
          try {
            txn?.rollback?.();
          } catch {
            // Throwing ROLLBACK_SENTINEL also triggers atomic rollback.
          }
          throw ROLLBACK_SENTINEL;
        }
        return exit.value;
      })
      .then(
        (value) => {
          markSettled();
          resume(Effect.succeed(value));
        },
        (err) => {
          onBodyDone();
          markSettled();
          if (err === ROLLBACK_SENTINEL && effectExit !== undefined) {
            resume(effectExit);
          } else {
            resume(
              Effect.fail(
                new SqlError({
                  reason: classifyDoSqliteError(err, 'Failed to commit transaction', 'commit'),
                }),
              ),
            );
          }
        },
      );

    return Effect.suspend(() => {
      interrupted = true;
      childFiber?.interruptUnsafe();
      return Effect.promise(() => settledPromise);
    });
  });
}

const runAfterCommitCallback = (effect: Effect.Effect<void, never, never>) =>
  Effect.ignoreCause(effect, {
    log: 'Unhandled',
    message: 'Unhandled error in DoSqliteClient.afterCommit callback',
  });

/**
 * Constructs an Effect 4 `SqlClient` backed by Cloudflare Durable Object
 * SQLite storage (`ctx.storage`).
 */
export function makeDoSqliteClient(
  storage: DurableObjectStorage,
  options: DoSqliteClientOptions = {},
): Effect.Effect<DoSqliteClientService, never, Reactivity.Reactivity> {
  return Effect.gen(function* () {
    const compiler = Statement.makeCompilerSqlite(options.transformQueryNames);
    const transformRows = options.transformResultNames
      ? Statement.defaultTransforms(options.transformResultNames).array
      : undefined;
    const guardForbidden = options.guardForbiddenTransactionSql ?? true;

    const connection = makeDoConnection(storage, guardForbidden);
    const semaphore = yield* Semaphore.make(1);
    const transactionService = SqlClient.TransactionConnection(doClientIdCounter++);
    const afterCommitBuffers = new WeakMap<
      SqlClient.TransactionConnection.Service,
      AfterCommitBuffer
    >();

    const lease: SqlConnection.Acquirer = Effect.uninterruptibleMask((restore) =>
      Effect.andThen(restore(semaphore.takeScoped(1)), Effect.succeed(connection)),
    );

    const borrower: SqlConnection.Borrower = (f) => semaphore.withPermit(f(connection));

    const spanAttributes: ReadonlyArray<readonly [string, unknown]> = Object.entries({
      [ATTR_DB_SYSTEM_NAME]: 'sqlite',
      ...options.spanAttributes,
    });

    const afterCommit: SqlClient.SqlClient['afterCommit'] = (effect) =>
      Effect.withFiber((fiber) => {
        const transaction = Context.getOrUndefined(fiber.context, transactionService);
        const buffer = transaction ? afterCommitBuffers.get(transaction) : undefined;
        if (buffer === undefined) {
          return runAfterCommitCallback(
            Effect.provideContext(effect, fiber.context) as Effect.Effect<void, never, never>,
          );
        }
        if (hasEnded(buffer)) {
          return Effect.die(new Error('SqlClient.afterCommit: the transaction has already ended'));
        }
        const callbackContext = Context.omit(transactionService)(fiber.context);
        buffer.callbacks.push(
          Effect.provideContext(effect, callbackContext) as Effect.Effect<void, never, never>,
        );
        return Effect.void;
      });

    const deferInvalidations = (reactivity: Reactivity.Reactivity): Reactivity.Reactivity => {
      const invalidate: Reactivity.Reactivity['invalidate'] = (keys) =>
        afterCommit(Effect.sync(() => reactivity.invalidateUnsafe(keys)));
      return {
        ...reactivity,
        invalidate,
        mutation: (keys, eff) => Effect.tap(eff, () => invalidate(keys)),
      };
    };

    const withTransaction: SqlClient.SqlClient['withTransaction'] = <R, E, A>(
      effect: Effect.Effect<A, E, R>,
    ): Effect.Effect<A, E | SqlError, R> =>
      Effect.uninterruptibleMask((restore) =>
        Effect.withFiber((fiber) => {
          const services = fiber.context;
          const connOption = Context.getOption(services, transactionService);

          if (connOption._tag === 'Some') {
            const parentLevel = connOption.value;
            const parentBuffer = afterCommitBuffers.get(parentLevel);
            if (parentBuffer !== undefined && hasEnded(parentBuffer)) {
              return transactionEnded;
            }
            const depth = parentLevel[1] + 1;
            const buffer: AfterCommitBuffer = {
              callbacks: [],
              parent: parentBuffer,
              open: true,
            };
            const level: SqlClient.TransactionConnection.Service = [
              makeGuardedConnection(connection, buffer),
              depth,
            ];
            afterCommitBuffers.set(level, buffer);
            const nestedContext = Context.add(services, transactionService, level);

            return Effect.onExit(
              Effect.provideContext(restore(effect), nestedContext as Context.Context<R>),
              (exit) =>
                Effect.sync(() => {
                  buffer.open = false;
                  if (
                    Exit.isSuccess(exit) &&
                    parentBuffer !== undefined &&
                    !hasEnded(parentBuffer)
                  ) {
                    parentBuffer.callbacks.push(...buffer.callbacks);
                  }
                  buffer.callbacks.length = 0;
                }),
            );
          }

          const reactivity = Context.getOrUndefined(services, Reactivity.Reactivity);
          const buffer: AfterCommitBuffer = {
            callbacks: [],
            parent: undefined,
            open: true,
          };
          const level: SqlClient.TransactionConnection.Service = [
            makeGuardedConnection(connection, buffer),
            0,
          ];
          afterCommitBuffers.set(level, buffer);

          let txContext = Context.add(services, transactionService, level);
          if (reactivity !== undefined) {
            txContext = Context.add(txContext, Reactivity.Reactivity, deferInvalidations(reactivity));
          }

          let committed = false;

          const runInStorageTx = Effect.acquireUseRelease(
            restore(semaphore.take(1)),
            () =>
              restore(
                runInsideDoTransaction(
                  storage,
                  Effect.provideContext(effect, txContext as Context.Context<R>),
                  () => {
                    buffer.open = false;
                  },
                ),
              ).pipe(
                Effect.tap(() =>
                  Effect.sync(() => {
                    committed = true;
                  }),
                ),
                Effect.ensuring(
                  Effect.sync(() => {
                    buffer.open = false;
                  }),
                ),
              ),
            () => semaphore.release(1),
          );

          return Effect.onExit(runInStorageTx, () => {
            if (!committed || buffer.callbacks.length === 0) {
              buffer.callbacks.length = 0;
              return Effect.void;
            }
            const pending = buffer.callbacks.splice(0, buffer.callbacks.length);
            return Effect.forEach(pending, runAfterCommitCallback, { discard: true });
          });
        }),
      );

    const forbidDefaultTxControl = (operation: string) => () =>
      Effect.fail(
        new SqlError({
          reason: new SqlSyntaxError({
            cause: new Error(`Raw SQL ${operation} is forbidden on Durable Object SQLite`),
            message: `Raw SQL ${operation} is forbidden on Durable Object SQLite`,
            operation,
          }),
        }),
      );

    const baseClient = yield* SqlClient.make({
      driver: 'sqlite-do',
      acquirer: lease,
      borrower,
      compiler,
      transactionAcquirer: lease,
      transactionService,
      spanAttributes,
      transformRows,
      begin: forbidDefaultTxControl('begin'),
      commit: forbidDefaultTxControl('commit'),
    });

    const client = Object.assign(baseClient, {
      withTransaction,
      afterCommit,
      [DoSqliteClientTypeId]: DoSqliteClientTypeId,
      storage,
      options,
    }) as DoSqliteClientService;

    // Ensure `safe` points to the client with overridden `withTransaction` and `afterCommit`.
    (client as { safe: DoSqliteClientService }).safe = client;

    return client;
  });
}

/**
 * Provides both `DoSqliteClient` and Effect's generic `SqlClient.SqlClient`
 * backed by a Cloudflare Durable Object's `ctx.storage`.
 */
export function layerDoSqlite(
  storage: DurableObjectStorage,
  options?: DoSqliteClientOptions,
): Layer.Layer<DoSqliteClient | SqlClient.SqlClient> {
  return Layer.effectContext(
    Effect.map(makeDoSqliteClient(storage, options), (client) =>
      Context.make(DoSqliteClient, client).pipe(Context.add(SqlClient.SqlClient, client)),
    ),
  ).pipe(Layer.provide(Reactivity.layer));
}

/**
 * Provides `DoSqliteClient`, `SqlClient.SqlClient`, and a `Database` tag ready
 * to plug directly into Clutch's sync engine (`@repo/sync/service/database`).
 *
 * - Pass Clutch's `Database` tag as the second argument for strict nominal
 *   TypeScript compatibility without coupling this adapter to `@repo/sync`.
 * - Omit the tag to bind the standalone `SyncDatabase` tag (`'sync/Database'`).
 */
export function layerDatabaseFromDo(
  storage: DurableObjectStorage,
  options?: DoSqliteClientOptions,
): Layer.Layer<SyncDatabase | DoSqliteClient | SqlClient.SqlClient>;
export function layerDatabaseFromDo<I>(
  storage: DurableObjectStorage,
  databaseTag: Context.Service<I, SqlClient.SqlClient>,
  options?: DoSqliteClientOptions,
): Layer.Layer<I | DoSqliteClient | SqlClient.SqlClient>;
export function layerDatabaseFromDo<I>(
  storage: DurableObjectStorage,
  tagOrOptions?: Context.Service<I, SqlClient.SqlClient> | DoSqliteClientOptions,
  maybeOptions?: DoSqliteClientOptions,
): Layer.Layer<any> {
  const hasTag = tagOrOptions !== undefined && Context.isKey(tagOrOptions);
  const tag = hasTag ? tagOrOptions : SyncDatabase;
  const options = hasTag ? maybeOptions : (tagOrOptions as DoSqliteClientOptions | undefined);

  return Layer.effectContext(
    Effect.map(makeDoSqliteClient(storage, options), (client) =>
      Context.make(DoSqliteClient, client).pipe(
        Context.add(SqlClient.SqlClient, client),
        Context.add(tag as Context.Service<any, SqlClient.SqlClient>, client),
      ),
    ),
  ).pipe(Layer.provide(Reactivity.layer));
}
