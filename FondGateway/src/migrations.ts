import { DatabaseSync } from "node:sqlite";

import { Effect, Schema } from "effect";

import { SecurityStateError } from "./errors.js";

export const SECURITY_SCHEMA_VERSION = 1;

const StrictDecodeOptions = { onExcessProperty: "error" } as const;
const IntegrityRowSchema = Schema.Struct({ integrity_check: Schema.String });
const JournalModeRowSchema = Schema.Struct({ journal_mode: Schema.String });
const SchemaVersionRowSchema = Schema.Struct({ version: Schema.Number });
const ColumnNameRowSchema = Schema.Struct({ name: Schema.String });
const WalCheckpointRowSchema = Schema.Struct({
  busy: Schema.Number,
  log: Schema.Number,
  checkpointed: Schema.Number,
});

const V1_COLUMNS = {
  schema_version: ["version", "applied_at"],
  installations: [
    "key_id",
    "public_key",
    "receipt",
    "sign_count",
    "created_at",
    "last_used_at",
  ],
  challenges: ["challenge_hash", "expires_at", "consumed_at"],
  recent_requests: ["request_id", "expires_at"],
  rate_limits: ["scope", "key_hash", "tokens", "updated_at"],
} as const;

const V1_MIGRATION = `
CREATE TABLE schema_version(
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);
CREATE TABLE installations(
  key_id TEXT PRIMARY KEY,
  public_key TEXT NOT NULL,
  receipt TEXT,
  sign_count INTEGER NOT NULL CHECK(sign_count >= 0),
  created_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL
);
CREATE TABLE challenges(
  challenge_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER
);
CREATE TABLE recent_requests(
  request_id TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
CREATE TABLE rate_limits(
  scope TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  tokens REAL NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(scope, key_hash)
);
`;

function decodeIntegrity(database: DatabaseSync): void {
  const rows = database.prepare("PRAGMA integrity_check").all();
  if (rows.length !== 1) {
    throw new Error("security database integrity check failed");
  }
  const row = Schema.decodeUnknownSync(IntegrityRowSchema, StrictDecodeOptions)(
    rows[0],
  );
  if (row.integrity_check !== "ok") {
    throw new Error("security database integrity check failed");
  }
}

function configure(database: DatabaseSync): void {
  database.exec("PRAGMA foreign_keys=ON");
  const journalMode = Schema.decodeUnknownSync(
    JournalModeRowSchema,
    StrictDecodeOptions,
  )(database.prepare("PRAGMA journal_mode=WAL").get());
  if (journalMode.journal_mode.toLowerCase() !== "wal") {
    throw new Error("security database WAL mode unavailable");
  }
  database.exec("PRAGMA busy_timeout=5000");
  database.exec("PRAGMA synchronous=FULL");
}

function currentVersion(database: DatabaseSync): number {
  const versionTable = database
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'schema_version'",
    )
    .get();
  if (versionTable === undefined) {
    return 0;
  }
  const row = database
    .prepare("SELECT version FROM schema_version ORDER BY version DESC LIMIT 1")
    .get();
  if (row === undefined) {
    return 0;
  }
  const decoded = Schema.decodeUnknownSync(
    SchemaVersionRowSchema,
    StrictDecodeOptions,
  )(row);
  if (!Number.isSafeInteger(decoded.version) || decoded.version < 0) {
    throw new Error("invalid security schema version");
  }
  return decoded.version;
}

function applyMigration(
  database: DatabaseSync,
  version: number,
  appliedAt: number,
): void {
  database.exec("BEGIN IMMEDIATE");
  try {
    if (version !== 1) {
      throw new Error("unsupported security schema migration");
    }
    database.exec(V1_MIGRATION);
    database
      .prepare("INSERT INTO schema_version(version, applied_at) VALUES (?, ?)")
      .run(version, appliedAt);
    database.exec("COMMIT");
  } catch (error) {
    try {
      database.exec("ROLLBACK");
    } catch {
      // The typed boundary below deliberately discards SQLite diagnostics.
    }
    throw error;
  }
}

export function assertCurrentSecuritySchema(database: DatabaseSync): void {
  const tables = database
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()
    .map((row) =>
      Schema.decodeUnknownSync(ColumnNameRowSchema, StrictDecodeOptions)(row).name,
    );
  const expectedTables = Object.keys(V1_COLUMNS).sort();
  if (
    tables.length !== expectedTables.length ||
    tables.some((table, index) => table !== expectedTables[index])
  ) {
    throw new Error("security database contains an unexpected table");
  }

  const columns = database.prepare(
    "SELECT name FROM pragma_table_info(?) ORDER BY cid",
  );
  for (const [table, expectedColumns] of Object.entries(V1_COLUMNS)) {
    const actualColumns = columns
      .all(table)
      .map((row) =>
        Schema.decodeUnknownSync(ColumnNameRowSchema, StrictDecodeOptions)(row)
          .name,
      );
    if (
      actualColumns.length !== expectedColumns.length ||
      actualColumns.some((column, index) => column !== expectedColumns[index])
    ) {
      throw new Error("security database contains an unexpected column");
    }
  }
}

export function assertDatabaseIntegrity(database: DatabaseSync): void {
  decodeIntegrity(database);
}

export function truncateWal(database: DatabaseSync): void {
  const row = Schema.decodeUnknownSync(
    WalCheckpointRowSchema,
    StrictDecodeOptions,
  )(database.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get());
  if (row.busy !== 0 || row.log !== 0 || row.checkpointed !== 0) {
    throw new Error("security database WAL checkpoint did not truncate");
  }
}

export function migrateSecurityDatabase(
  database: DatabaseSync,
  appliedAt: number = Date.now(),
): Effect.Effect<void, SecurityStateError> {
  return Effect.uninterruptible(
    Effect.try({
      try: () => {
        configure(database);
        decodeIntegrity(database);
        const installedVersion = currentVersion(database);
        if (installedVersion > SECURITY_SCHEMA_VERSION) {
          throw new Error("security schema is newer than this gateway");
        }
        for (
          let version = installedVersion + 1;
          version <= SECURITY_SCHEMA_VERSION;
          version += 1
        ) {
          applyMigration(database, version, appliedAt);
        }
        assertCurrentSecuritySchema(database);
        decodeIntegrity(database);
      },
      catch: () => new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
    }),
  );
}
