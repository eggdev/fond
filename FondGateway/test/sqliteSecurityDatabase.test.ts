import { Buffer } from "node:buffer";
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { Effect, Exit, Fiber } from "effect";
import { describe, expect, it } from "vitest";

import { sha256Hex } from "../src/appAttest.js";
import type { SQLiteSecurityDatabaseService } from "../src/sqliteSecurityDatabase.js";
import {
  APP_ATTEST_RATE_LIMIT_CAPACITY,
  APP_ATTEST_RATE_LIMIT_PERIOD_MILLISECONDS,
} from "../src/securityCore.js";
import {
  INSTALLATION_RETENTION_MILLISECONDS,
  SQLiteSecurityDatabase,
} from "../src/sqliteSecurityDatabase.js";

const now = Date.UTC(2026, 6, 22, 12, 0, 0);
const challenge = "private-plaintext-challenge-that-must-never-be-persisted";
const challengeHash = sha256Hex(Buffer.from(challenge, "utf8"));

const installation = (keyId: string, lastUsedAt = now) => ({
  keyId,
  publicKey: `public-key-${keyId}`,
  receipt: null,
  signCount: 0,
  createdAt: now - 1_000,
  lastUsedAt,
});

async function withTemporaryDirectory<A>(
  operation: (directory: string) => Promise<A>,
): Promise<A> {
  const directory = mkdtempSync(join(tmpdir(), "fond-security-state-"));
  try {
    return await operation(directory);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
}

function runWithDatabase<A>(
  path: string,
  effect: Effect.Effect<A, unknown, SQLiteSecurityDatabase>,
): Promise<A> {
  return Effect.runPromise(
    Effect.scoped(effect.pipe(Effect.provide(SQLiteSecurityDatabase.layer(path)))),
  );
}

function tableNames(database: DatabaseSync): string[] {
  return database
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name",
    )
    .all()
    .map((row) => row.name as string);
}

function columnNames(database: DatabaseSync, table: string): string[] {
  return database
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((row) => row.name as string);
}

function readInstallationCount(path: string): number {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    const row = database.prepare("SELECT count(*) AS count FROM installations").get();
    return Number(row?.count);
  } finally {
    database.close();
  }
}

describe("SQLiteSecurityDatabase", () => {
  it("configures and migrates a fresh database to the exact v1 allowlist", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");

      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.checkHealth;
        }),
      );

      const database = new DatabaseSync(path);
      try {
        expect(tableNames(database)).toEqual([
          "challenges",
          "installations",
          "rate_limits",
          "recent_requests",
          "schema_version",
        ]);
        expect(columnNames(database, "schema_version")).toEqual([
          "version",
          "applied_at",
        ]);
        expect(columnNames(database, "installations")).toEqual([
          "key_id",
          "public_key",
          "receipt",
          "sign_count",
          "created_at",
          "last_used_at",
        ]);
        expect(columnNames(database, "challenges")).toEqual([
          "challenge_hash",
          "expires_at",
          "consumed_at",
        ]);
        expect(columnNames(database, "recent_requests")).toEqual([
          "request_id",
          "expires_at",
        ]);
        expect(columnNames(database, "rate_limits")).toEqual([
          "scope",
          "key_hash",
          "tokens",
          "updated_at",
        ]);
        expect(
          database.prepare("SELECT version FROM schema_version").all(),
        ).toEqual([{ version: 1 }]);
        expect(database.prepare("PRAGMA journal_mode").get()?.journal_mode).toBe(
          "wal",
        );
        expect(database.prepare("PRAGMA synchronous").get()?.synchronous).toBe(2);
        expect(database.prepare("PRAGMA integrity_check").get()?.integrity_check).toBe(
          "ok",
        );
      } finally {
        database.close();
      }
    }));

  it("rolls back the whole v1 migration when a statement fails", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const seed = new DatabaseSync(path);
      seed.exec("CREATE TABLE challenges(unexpected TEXT NOT NULL)");
      seed.close();

      const exit = await Effect.runPromiseExit(
        Effect.scoped(
          Effect.void.pipe(Effect.provide(SQLiteSecurityDatabase.layer(path))),
        ),
      );
      expect(Exit.isFailure(exit)).toBe(true);

      const database = new DatabaseSync(path);
      try {
        expect(tableNames(database)).toEqual(["challenges"]);
      } finally {
        database.close();
      }
    }));

  it("rejects asynchronous transaction callbacks and rolls back their writes", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const exits = await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          const promiseExit = yield* Effect.exit(
            database.transaction((transaction) => {
              transaction.insertChallenge(
                {
                  challengeHash: sha256Hex(Buffer.from("promise", "utf8")),
                  expiresAt: now + 60_000,
                  consumedAt: null,
                },
                now,
              );
              return Promise.resolve();
            }),
          );
          const effectExit = yield* Effect.exit(
            database.transaction((transaction) => {
              transaction.insertChallenge(
                {
                  challengeHash: sha256Hex(Buffer.from("effect", "utf8")),
                  expiresAt: now + 60_000,
                  consumedAt: null,
                },
                now,
              );
              return Effect.void;
            }),
          );
          return [promiseExit, effectExit] as const;
        }),
      );

      expect(Exit.isFailure(exits[0])).toBe(true);
      expect(Exit.isFailure(exits[1])).toBe(true);
      const database = new DatabaseSync(path, { readOnly: true });
      try {
        expect(
          database.prepare("SELECT count(*) AS count FROM challenges").get(),
        ).toEqual({ count: 0 });
      } finally {
        database.close();
      }
    }));

  it("rolls back challenge consumption when attestation insertion fails", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const reusable = await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.transaction((transaction) => {
            transaction.insertInstallation(installation("existing"));
            transaction.insertChallenge(
              { challengeHash, expiresAt: now + 60_000, consumedAt: null },
              now,
            );
          });

          const failed = yield* Effect.exit(
            database.transaction((transaction) => {
              if (!transaction.consumeChallenge(challengeHash, now)) {
                throw new Error("injected challenge failure");
              }
              if (transaction.insertInstallation(installation("replacement"))) {
                throw new Error("injected insertion unexpectedly succeeded");
              }
              throw new Error("injected attestation insertion failure");
            }),
          );
          expect(Exit.isFailure(failed)).toBe(true);

          return yield* database.transaction((transaction) =>
            transaction.consumeChallenge(challengeHash, now + 1),
          );
        }),
      );

      expect(reusable).toBe(true);
    }));

  it("allows only one concurrent reservation for a request ID", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const results = await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          return yield* Effect.all(
            [
              database.transaction((transaction) =>
                transaction.reserveRequest("same-request", now + 60_000, now),
              ),
              database.transaction((transaction) =>
                transaction.reserveRequest("same-request", now + 60_000, now),
              ),
            ],
            { concurrency: "unbounded" },
          );
        }),
      );

      expect(results.filter(Boolean)).toHaveLength(1);
    }));

  it("cleans expired requests in the reservation transaction", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.transaction((transaction) =>
            transaction.reserveRequest("expired", now, now - 1),
          );
          yield* database.transaction((transaction) =>
            transaction.reserveRequest("fresh", now + 60_000, now),
          );
        }),
      );

      const database = new DatabaseSync(path, { readOnly: true });
      try {
        expect(
          database
            .prepare("SELECT request_id FROM recent_requests ORDER BY request_id")
            .all(),
        ).toEqual([{ request_id: "fresh" }]);
      } finally {
        database.close();
      }
    }));

  it("allows only one expected sign-count advance", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const result = await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.transaction((transaction) => {
            transaction.insertInstallation(installation("counter-key"));
          });
          const winners = yield* Effect.all(
            [
              database.transaction((transaction) =>
                transaction.advanceSignCount("counter-key", 0, 1, now + 1),
              ),
              database.transaction((transaction) =>
                transaction.advanceSignCount("counter-key", 0, 2, now + 1),
              ),
            ],
            { concurrency: "unbounded" },
          );
          const stored = yield* database.transaction((transaction) =>
            transaction.getInstallation("counter-key"),
          );
          return { stored, winners };
        }),
      );

      expect(result.winners.filter(Boolean)).toHaveLength(1);
      expect(result.stored?.signCount).toBe(
        result.winners[0] ? 1 : 2,
      );
    }));

  it("stores challenge hashes but never plaintext and cleans expired challenges", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.transaction((transaction) => {
            transaction.insertChallenge(
              {
                challengeHash: sha256Hex(Buffer.from("expired", "utf8")),
                expiresAt: now,
                consumedAt: null,
              },
              now - 1,
            );
          });
          yield* database.transaction((transaction) =>
            transaction.insertChallenge(
              { challengeHash, expiresAt: now + 60_000, consumedAt: null },
              now,
            ),
          );
        }),
      );

      const database = new DatabaseSync(path, { readOnly: true });
      try {
        expect(database.prepare("SELECT * FROM challenges").all()).toEqual([
          {
            challenge_hash: challengeHash,
            expires_at: now + 60_000,
            consumed_at: null,
          },
        ]);
      } finally {
        database.close();
      }
      expect(readFileSync(path).includes(Buffer.from(challenge, "utf8"))).toBe(false);
    }));

  it("rejects a row that does not decode as the installation schema", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      await runWithDatabase(path, Effect.void);
      const database = new DatabaseSync(path);
      database
        .prepare(
          `INSERT INTO installations(
            key_id, public_key, receipt, sign_count, created_at, last_used_at
          ) VALUES (?, ?, NULL, 1.5, ?, ?)`,
        )
        .run("malformed", "public-key", now, now);
      database.close();

      const exit = await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const service = yield* SQLiteSecurityDatabase;
            return yield* service.transaction((transaction) =>
              transaction.getInstallation("malformed"),
            );
          }).pipe(
            Effect.exit,
            Effect.provide(SQLiteSecurityDatabase.layer(path)),
          ),
        ),
      );
      expect(Exit.isFailure(exit)).toBe(true);
    }));

  it("purges installations inactive for 180 days and their counters", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const staleKey = "stale-installation";
      const activeKey = "active-installation";
      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.transaction((transaction) => {
            transaction.insertInstallation(
              installation(staleKey, now - INSTALLATION_RETENTION_MILLISECONDS),
            );
            transaction.insertInstallation(
              installation(
                activeKey,
                now - INSTALLATION_RETENTION_MILLISECONDS + 1,
              ),
            );
          });
        }),
      );

      const seed = new DatabaseSync(path);
      const insertCounter = seed.prepare(
        "INSERT INTO rate_limits(scope, key_hash, tokens, updated_at) VALUES (?, ?, ?, ?)",
      );
      insertCounter.run(
        "installation",
        sha256Hex(Buffer.from(staleKey, "utf8")),
        1,
        now,
      );
      insertCounter.run(
        "installation",
        sha256Hex(Buffer.from(activeKey, "utf8")),
        1,
        now,
      );
      seed.close();

      const removed = await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          return yield* database.purgeInactiveInstallations(now);
        }),
      );
      expect(removed).toBe(1);

      const database = new DatabaseSync(path, { readOnly: true });
      try {
        expect(
          database.prepare("SELECT key_id FROM installations").all(),
        ).toEqual([{ key_id: activeKey }]);
        expect(
          database.prepare("SELECT key_hash FROM rate_limits").all(),
        ).toEqual([
          { key_hash: sha256Hex(Buffer.from(activeKey, "utf8")) },
        ]);
      } finally {
        database.close();
      }
    }));

  it("interrupts only after a synchronous transaction reaches a complete commit", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          const fiber = yield* Effect.fork(
            database
              .transaction((transaction) => {
                transaction.insertChallenge(
                  { challengeHash, expiresAt: now + 60_000, consumedAt: null },
                  now,
                );
                transaction.insertInstallation(installation("interrupt-key"));
              })
              .pipe(Effect.zipRight(Effect.never)),
          );
          yield* Effect.yieldNow();
          yield* Fiber.interrupt(fiber);
        }),
      );

      const database = new DatabaseSync(path, { readOnly: true });
      try {
        const challengeCount = Number(
          database.prepare("SELECT count(*) AS count FROM challenges").get()?.count,
        );
        const installationCount = readInstallationCount(path);
        expect([challengeCount, installationCount]).toEqual([1, 1]);
      } finally {
        database.close();
      }
    }));

  it("creates a verified checkpoint that a v1 reader can restore", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const checkpointPath = join(directory, "encrypted-volume", "security.sqlite");
      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          yield* database.transaction((transaction) => {
            transaction.insertInstallation(installation("checkpoint-key"));
          });
          yield* database.checkpoint(checkpointPath);
        }),
      );

      const restored = new DatabaseSync(checkpointPath, { readOnly: true });
      try {
        expect(restored.prepare("PRAGMA integrity_check").get()?.integrity_check).toBe(
          "ok",
        );
        expect(restored.prepare("SELECT version FROM schema_version").get()).toEqual({
          version: 1,
        });
        expect(
          restored
            .prepare(
              `SELECT key_id, public_key, receipt, sign_count, created_at, last_used_at
               FROM installations`,
            )
            .get(),
        ).toEqual({
          key_id: "checkpoint-key",
          public_key: "public-key-checkpoint-key",
          receipt: null,
          sign_count: 0,
          created_at: now - 1_000,
          last_used_at: now,
        });
      } finally {
        restored.close();
      }
    }));

  it("never replaces an existing checkpoint destination", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const checkpointPath = join(directory, "existing-checkpoint");
      writeFileSync(checkpointPath, "do-not-replace", { flag: "wx" });

      const exit = await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          return yield* Effect.exit(database.checkpoint(checkpointPath));
        }),
      );

      expect(Exit.isFailure(exit)).toBe(true);
      expect(readFileSync(checkpointPath, "utf8")).toBe("do-not-replace");
    }));

  it("checkpoints and closes the handle during scoped release", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      let captured: SQLiteSecurityDatabaseService | undefined;
      await runWithDatabase(
        path,
        Effect.gen(function* () {
          captured = yield* SQLiteSecurityDatabase;
          yield* captured.transaction((transaction) => {
            transaction.insertInstallation(installation("release-key"));
          });
        }),
      );

      const closed = await Effect.runPromise(Effect.exit(captured!.checkHealth));
      expect(Exit.isFailure(closed)).toBe(true);
      expect(readInstallationCount(path)).toBe(1);
      const walPath = `${path}-wal`;
      expect(!existsSync(walPath) || statSync(walPath).size === 0).toBe(true);

      const descriptor = openSync(path, "r");
      closeSync(descriptor);
    }));
  it("persists and refills the global token bucket atomically", () =>
    withTemporaryDirectory(async (directory) => {
      const path = join(directory, "security.sqlite");
      const refillPerMillisecond =
        APP_ATTEST_RATE_LIMIT_CAPACITY /
        APP_ATTEST_RATE_LIMIT_PERIOD_MILLISECONDS;

      await runWithDatabase(
        path,
        Effect.gen(function* () {
          const database = yield* SQLiteSecurityDatabase;
          for (
            let index = 0;
            index < APP_ATTEST_RATE_LIMIT_CAPACITY;
            index += 1
          ) {
            const allowed = yield* database.transaction((transaction) =>
              transaction.consumeRateLimit(
                "app_attest_ingress",
                "global",
                APP_ATTEST_RATE_LIMIT_CAPACITY,
                refillPerMillisecond,
                now,
              ),
            );
            expect(allowed).toBe(true);
          }
          const rejected = yield* database.transaction((transaction) =>
            transaction.consumeRateLimit(
              "app_attest_ingress",
              "global",
              APP_ATTEST_RATE_LIMIT_CAPACITY,
              refillPerMillisecond,
              now,
            ),
          );
          expect(rejected).toBe(false);

          const refilled = yield* database.transaction((transaction) =>
            transaction.consumeRateLimit(
              "app_attest_ingress",
              "global",
              APP_ATTEST_RATE_LIMIT_CAPACITY,
              refillPerMillisecond,
              now +
                APP_ATTEST_RATE_LIMIT_PERIOD_MILLISECONDS /
                  APP_ATTEST_RATE_LIMIT_CAPACITY,
            ),
          );
          expect(refilled).toBe(true);
        }),
      );
    }));

});
