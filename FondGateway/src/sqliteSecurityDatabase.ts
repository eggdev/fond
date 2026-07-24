import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import {
  chmodSync,
  closeSync,
  constants as fsConstants,
  copyFileSync,
  existsSync,
  fsyncSync,
  linkSync,
  mkdirSync,
  openSync,
  unlinkSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";

import { Context, Effect, Layer, Schema } from "effect";

import { sha256Hex } from "./appAttest.js";
import { SecurityStateError } from "./errors.js";
import {
  assertCurrentSecuritySchema,
  assertDatabaseIntegrity,
  migrateSecurityDatabase,
  truncateWal,
} from "./migrations.js";
import {
  SecurityDatabase,
  type InstallationRecord,
  type SecurityDatabaseService,
  type SecurityTransaction,
} from "./securityCore.js";

export const INSTALLATION_RETENTION_MILLISECONDS = 180 * 24 * 60 * 60 * 1_000;

const StrictDecodeOptions = { onExcessProperty: "error" } as const;
const InstallationRowSchema = Schema.Struct({
  keyId: Schema.String,
  publicKey: Schema.String,
  receipt: Schema.NullOr(Schema.String),
  signCount: Schema.Number,
  createdAt: Schema.Number,
  lastUsedAt: Schema.Number,
});
const KeyIdRowSchema = Schema.Struct({ keyId: Schema.String });
const PingRowSchema = Schema.Struct({ healthy: Schema.Literal(1) });
const RateLimitRowSchema = Schema.Struct({
  tokens: Schema.Number,
  updatedAt: Schema.Number,
});

export interface SQLiteSecurityDatabaseService extends SecurityDatabaseService {
  readonly migrate: Effect.Effect<void, SecurityStateError>;
  readonly checkpoint: (
    destinationPath: string,
  ) => Effect.Effect<void, SecurityStateError>;
}

interface PreparedStatements {
  readonly readHealth: StatementSync;
  readonly deleteExpiredChallenges: StatementSync;
  readonly insertChallenge: StatementSync;
  readonly consumeChallenge: StatementSync;
  readonly getInstallation: StatementSync;
  readonly insertInstallation: StatementSync;
  readonly deleteExpiredRequests: StatementSync;
  readonly reserveRequest: StatementSync;
  readonly getRateLimit: StatementSync;
  readonly upsertRateLimit: StatementSync;
  readonly writeHealthCheck: StatementSync;
  readonly deleteHealthCheck: StatementSync;
  readonly advanceSignCount: StatementSync;
  readonly staleInstallationKeys: StatementSync;
  readonly deleteRateLimitsForKey: StatementSync;
  readonly deleteStaleInstallations: StatementSync;
}

function changedOne(result: { readonly changes: number | bigint }): boolean {
  return result.changes === 1 || result.changes === 1n;
}

function decodeInstallation(row: unknown): InstallationRecord {
  const decoded = Schema.decodeUnknownSync(
    InstallationRowSchema,
    StrictDecodeOptions,
  )(row);
  if (
    !Number.isSafeInteger(decoded.signCount) ||
    decoded.signCount < 0 ||
    !Number.isSafeInteger(decoded.createdAt) ||
    !Number.isSafeInteger(decoded.lastUsedAt)
  ) {
    throw new Error("invalid installation row");
  }
  return decoded;
}

function assertSynchronousResult(value: unknown): void {
  if (Effect.isEffect(value)) {
    throw new Error("an Effect cannot escape a security transaction callback");
  }
  if (
    (typeof value === "object" || typeof value === "function") &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  ) {
    throw new Error("a Promise cannot escape a security transaction callback");
  }
}

function prepareStatements(database: DatabaseSync) {
  return {
    readHealth: database.prepare("SELECT 1 AS healthy"),
    deleteExpiredChallenges: database.prepare(
      "DELETE FROM challenges WHERE expires_at <= ?",
    ),
    insertChallenge: database.prepare(
      `INSERT OR IGNORE INTO challenges(
        challenge_hash, expires_at, consumed_at
      ) VALUES (?, ?, ?)`,
    ),
    consumeChallenge: database.prepare(
      `UPDATE challenges
       SET consumed_at = ?
       WHERE challenge_hash = ? AND consumed_at IS NULL AND expires_at > ?`,
    ),
    getInstallation: database.prepare(
      `SELECT
         key_id AS keyId,
         public_key AS publicKey,
         receipt,
         sign_count AS signCount,
         created_at AS createdAt,
         last_used_at AS lastUsedAt
       FROM installations
       WHERE key_id = ?`,
    ),
    insertInstallation: database.prepare(
      `INSERT OR IGNORE INTO installations(
        key_id, public_key, receipt, sign_count, created_at, last_used_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    ),
    deleteExpiredRequests: database.prepare(
      "DELETE FROM recent_requests WHERE expires_at <= ?",
    ),
    reserveRequest: database.prepare(
      "INSERT OR IGNORE INTO recent_requests(request_id, expires_at) VALUES (?, ?)",
    ),
    getRateLimit: database.prepare(
      `SELECT tokens, updated_at AS updatedAt
       FROM rate_limits WHERE scope = ? AND key_hash = ?`,
    ),
    upsertRateLimit: database.prepare(
      `INSERT INTO rate_limits(scope, key_hash, tokens, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(scope, key_hash) DO UPDATE SET
         tokens = excluded.tokens,
         updated_at = excluded.updated_at`,
    ),
    writeHealthCheck: database.prepare(
      `INSERT INTO rate_limits(scope, key_hash, tokens, updated_at)
       VALUES ('__health', '__health', 0, ?)
       ON CONFLICT(scope, key_hash) DO UPDATE SET updated_at = excluded.updated_at`,
    ),
    deleteHealthCheck: database.prepare(
      "DELETE FROM rate_limits WHERE scope = '__health' AND key_hash = '__health'",
    ),
    advanceSignCount: database.prepare(
      `UPDATE installations
       SET sign_count = ?, last_used_at = ?
       WHERE key_id = ? AND sign_count = ? AND ? > sign_count`,
    ),
    staleInstallationKeys: database.prepare(
      "SELECT key_id AS keyId FROM installations WHERE last_used_at <= ?",
    ),
    deleteRateLimitsForKey: database.prepare(
      "DELETE FROM rate_limits WHERE key_hash = ?",
    ),
    deleteStaleInstallations: database.prepare(
      "DELETE FROM installations WHERE last_used_at <= ?",
    ),
  };
}

function makeTransaction(
  statements: PreparedStatements,
): SecurityTransaction {
  return {
    insertChallenge(record, currentTime = Date.now()) {
      statements.deleteExpiredChallenges.run(currentTime);
      return changedOne(
        statements.insertChallenge.run(
          record.challengeHash,
          record.expiresAt,
          record.consumedAt,
        ),
      );
    },
    consumeChallenge(challengeHash, currentTime) {
      return changedOne(
        statements.consumeChallenge.run(
          currentTime,
          challengeHash,
          currentTime,
        ),
      );
    },
    getInstallation(keyId) {
      const row = statements.getInstallation.get(keyId);
      return row === undefined ? null : decodeInstallation(row);
    },
    insertInstallation(record) {
      return changedOne(
        statements.insertInstallation.run(
          record.keyId,
          record.publicKey,
          record.receipt,
          record.signCount,
          record.createdAt,
          record.lastUsedAt,
        ),
      );
    },
    reserveRequest(requestId, expiresAt, currentTime) {
      statements.deleteExpiredRequests.run(currentTime);
      return changedOne(statements.reserveRequest.run(requestId, expiresAt));
    },
    consumeRateLimit(
      scope,
      keyHash,
      capacity,
      refillPerMillisecond,
      currentTime,
    ) {
      if (
        scope.length === 0 ||
        keyHash.length === 0 ||
        !Number.isFinite(capacity) ||
        capacity <= 0 ||
        !Number.isFinite(refillPerMillisecond) ||
        refillPerMillisecond <= 0 ||
        !Number.isSafeInteger(currentTime)
      ) {
        throw new Error("invalid rate limit input");
      }
      const row = statements.getRateLimit.get(scope, keyHash);
      const previous =
        row === undefined
          ? null
          : Schema.decodeUnknownSync(RateLimitRowSchema, StrictDecodeOptions)(
              row,
            );
      if (
        previous !== null &&
        (!Number.isFinite(previous.tokens) ||
          previous.tokens < 0 ||
          !Number.isSafeInteger(previous.updatedAt))
      ) {
        throw new Error("invalid rate limit row");
      }
      const elapsed = Math.max(
        0,
        currentTime - (previous?.updatedAt ?? currentTime),
      );
      const available = Math.min(
        capacity,
        (previous?.tokens ?? capacity) + elapsed * refillPerMillisecond,
      );
      const allowed = available >= 1;
      statements.upsertRateLimit.run(
        scope,
        keyHash,
        allowed ? available - 1 : available,
        Math.max(previous?.updatedAt ?? currentTime, currentTime),
      );
      return allowed;
    },
    advanceSignCount(
      keyId,
      expectedSignCount,
      nextSignCount,
      lastUsedAt,
    ) {
      return changedOne(
        statements.advanceSignCount.run(
          nextSignCount,
          lastUsedAt,
          keyId,
          expectedSignCount,
          nextSignCount,
        ),
      );
    },
  };
}

function makeTransactionEffect(
  database: DatabaseSync,
  transactionService: SecurityTransaction,
): SecurityDatabaseService["transaction"] {
  return <A>(operation: (transaction: SecurityTransaction) => A) =>
    Effect.uninterruptible(
      Effect.try({
        try: () => {
          database.exec("BEGIN IMMEDIATE");
          try {
            const value = operation(transactionService);
            assertSynchronousResult(value);
            database.exec("COMMIT");
            return value;
          } catch (error) {
            try {
              database.exec("ROLLBACK");
            } catch {
              // Never expose SQLite diagnostics at the service boundary.
            }
            throw error;
          }
        },
        catch: () => new SecurityStateError("SECURITY_TRANSACTION_FAILED"),
      }),
    );
}

function fsyncFile(path: string): void {
  const descriptor = openSync(path, fsConstants.O_RDONLY);
  try {
    fsyncSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
}

function fsyncDirectory(path: string): void {
  const descriptor = openSync(path, fsConstants.O_RDONLY);
  try {
    fsyncSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
}

function makeCheckpoint(
  database: DatabaseSync,
  sourcePath: string,
): SQLiteSecurityDatabaseService["checkpoint"] {
  return (destinationPath) =>
    Effect.uninterruptible(
      Effect.try({
        try: () => {
          if (destinationPath.length === 0 || existsSync(destinationPath)) {
            throw new Error("checkpoint destination must be new");
          }

          truncateWal(database);
          assertDatabaseIntegrity(database);
          assertCurrentSecuritySchema(database);

          const destinationDirectory = dirname(destinationPath);
          mkdirSync(destinationDirectory, { mode: 0o700, recursive: true });
          const temporaryPath = join(
            destinationDirectory,
            `.${basename(destinationPath)}.${randomUUID()}.tmp`,
          );
          try {
            copyFileSync(
              sourcePath,
              temporaryPath,
              fsConstants.COPYFILE_EXCL,
            );
            chmodSync(temporaryPath, 0o600);
            fsyncFile(temporaryPath);

            const verificationDatabase = new DatabaseSync(temporaryPath, {
              readOnly: true,
            });
            try {
              assertDatabaseIntegrity(verificationDatabase);
              assertCurrentSecuritySchema(verificationDatabase);
            } finally {
              verificationDatabase.close();
            }

            linkSync(temporaryPath, destinationPath);
            fsyncDirectory(destinationDirectory);
            unlinkSync(temporaryPath);
            fsyncDirectory(destinationDirectory);
          } finally {
            if (existsSync(temporaryPath)) {
              try {
                unlinkSync(temporaryPath);
              } catch {
                // Cleanup is best effort and never reveals a filesystem cause.
              }
            }
          }
        },
        catch: () => new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
      }),
    );
}

function makeService(
  database: DatabaseSync,
  path: string,
): SQLiteSecurityDatabaseService {
  const statements = prepareStatements(database);
  const transaction = makeTransactionEffect(
    database,
    makeTransaction(statements),
  );
  const readHealth = Effect.uninterruptible(
    Effect.try({
      try: () => {
        Schema.decodeUnknownSync(PingRowSchema, StrictDecodeOptions)(
          statements.readHealth.get(),
        );
      },
      catch: () => new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
    }),
  );
  const checkHealth = readHealth.pipe(
    Effect.zipRight(
      transaction(() => {
        statements.writeHealthCheck.run(Date.now());
        statements.deleteHealthCheck.run();
      }),
    ),
  );
  return {
    transaction,
    checkHealth,
    migrate: migrateSecurityDatabase(database),
    purgeInactiveInstallations: (currentTime) =>
      transaction(() => {
        const threshold = currentTime - INSTALLATION_RETENTION_MILLISECONDS;
        const keys = statements.staleInstallationKeys.all(threshold).map((row) =>
          Schema.decodeUnknownSync(KeyIdRowSchema, StrictDecodeOptions)(row),
        );
        for (const { keyId } of keys) {
          statements.deleteRateLimitsForKey.run(
            sha256Hex(Buffer.from(keyId, "utf8")),
          );
        }
        const result = statements.deleteStaleInstallations.run(threshold);
        return Number(result.changes);
      }),
    checkpoint: makeCheckpoint(database, path),
  };
}

function releaseDatabase(database: DatabaseSync): Effect.Effect<void> {
  return Effect.uninterruptible(
    Effect.sync(() => {
      try {
        database.exec("PRAGMA busy_timeout=1000");
        truncateWal(database);
      } catch {
        // Release is privacy-safe and bounded by SQLite's local busy timeout.
      } finally {
        try {
          database.close();
        } catch {
          // Finalization never logs or propagates sensitive SQLite diagnostics.
        }
      }
    }),
  );
}

export class SQLiteSecurityDatabase extends Context.Tag(
  "fond/SQLiteSecurityDatabase",
)<SQLiteSecurityDatabase, SQLiteSecurityDatabaseService>() {
  static layer(
    path: string,
  ): Layer.Layer<
    SQLiteSecurityDatabase | SecurityDatabase,
    SecurityStateError
  > {
    const acquire = Effect.acquireRelease(
      Effect.try({
        try: () => new DatabaseSync(path),
        catch: () => new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
      }),
      releaseDatabase,
    ).pipe(
      Effect.tap((database) => migrateSecurityDatabase(database)),
      Effect.map((database) => makeService(database, path)),
    );

    return Layer.scopedContext(
      acquire.pipe(
        Effect.map((service) =>
          Context.make(SecurityDatabase, service).pipe(
            Context.add(SQLiteSecurityDatabase, service),
          ),
        ),
      ),
    );
  }
}
