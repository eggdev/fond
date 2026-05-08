import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

const maintenanceDatabaseUrl =
  process.env.FOND_TEST_MAINTENANCE_DATABASE_URL ??
  "postgresql://fond:fond@127.0.0.1:5432/postgres";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export interface IsolatedMigratedTestDatabase {
  readonly databaseName: string;
  readonly databaseUrl: string;
  readonly sql: postgres.Sql;
  readonly close: () => Promise<void>;
  readonly countPantryItemEventsForHousehold: (householdId: string) => Promise<number>;
  readonly countPantryItemsForHousehold: (householdId: string) => Promise<number>;
  readonly countRows: (tableName: string) => Promise<number>;
  readonly insertHousehold: (name: string) => Promise<string>;
  readonly insertUser: (input: {
    readonly id?: string;
    readonly displayName: string;
    readonly email?: string | null;
  }) => Promise<string>;
}

const assertLocalDatabaseUrl = (connectionString: string) => {
  const url = new URL(connectionString);
  const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

  if (!localHosts.has(url.hostname)) {
    throw new Error("Refusing to run integration tests against a non-local Postgres host.");
  }
};

const databaseUrlFor = (databaseName: string) => {
  const url = new URL(maintenanceDatabaseUrl);
  url.pathname = `/${databaseName}`;
  return url.toString();
};

const createTestSql = (connectionString: string) =>
  postgres(connectionString, { max: 1, connect_timeout: 3, idle_timeout: 1 });

const isConnectionCleanupError = (error: unknown) => {
  const code =
    typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";

  return code === "CONNECTION_DESTROYED" || code === "ECONNREFUSED";
};

const closeTestSql = async (sql: postgres.Sql) => {
  try {
    await sql.end({ timeout: 0 });
  } catch (error) {
    if (!isConnectionCleanupError(error)) {
      throw error;
    }
  }
};

const applyMigrations = async (sql: postgres.Sql) => {
  const migrationFiles = readdirSync(migrationsDir)
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort();

  for (const migrationFile of migrationFiles) {
    const migrationSql = readFileSync(join(migrationsDir, migrationFile), "utf8");
    const statements = migrationSql
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await sql.unsafe(statement);
    }
  }
};

export const createIsolatedMigratedTestDatabase =
  async (): Promise<IsolatedMigratedTestDatabase> => {
    assertLocalDatabaseUrl(maintenanceDatabaseUrl);

    const databaseName = `fond_test_${crypto.randomUUID().replaceAll("-", "_")}`;
    const adminSql = createTestSql(maintenanceDatabaseUrl);

    await adminSql`create database ${adminSql(databaseName)}`;

    const databaseUrl = databaseUrlFor(databaseName);
    const sql = createTestSql(databaseUrl);
    let closed = false;

    await applyMigrations(sql);

    return {
      databaseName,
      databaseUrl,
      sql,
      close: async () => {
        if (closed) {
          return;
        }

        closed = true;
        await closeTestSql(sql);
        await adminSql`drop database if exists ${adminSql(databaseName)} with (force)`;
        await closeTestSql(adminSql);
      },
      countPantryItemEventsForHousehold: async (householdId: string) => {
        const [{ count }] = await sql<[{ count: string }]>`
          select count(*)::text as count from pantry_item_events where household_id = ${householdId}
        `;

        return Number(count);
      },
      countPantryItemsForHousehold: async (householdId: string) => {
        const [{ count }] = await sql<[{ count: string }]>`
          select count(*)::text as count from pantry_items where household_id = ${householdId}
        `;

        return Number(count);
      },
      countRows: async (tableName: string) => {
        if (!/^[a-z_]+$/.test(tableName)) {
          throw new Error("Invalid test table name.");
        }
        const [{ count }] = await sql<[{ count: string }]>`
          select count(*)::text as count from ${sql(tableName)}
        `;

        return Number(count);
      },
      insertHousehold: async (name: string) => {
        const [{ householdId }] = await sql<
          [{ householdId: string }]
        >`insert into households (name) values (${name}) returning id as "householdId"`;

        return householdId;
      },
      insertUser: async (input) => {
        const [{ userId }] = await sql<[{ userId: string }]>`
          insert into users (id, display_name, email)
          values (${input.id ?? crypto.randomUUID()}, ${input.displayName}, ${input.email ?? null})
          returning id as "userId"
        `;

        return userId;
      },
    };
  };
