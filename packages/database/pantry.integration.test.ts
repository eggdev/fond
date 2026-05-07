import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { createPantryItem } from "@repo/database/queries/create-pantry-item";
import { ConsumeIdempotencyFingerprintMismatchError } from "@repo/database/queries/consume-pantry-item-by-name";
import { listPantryContents } from "@repo/database/queries/list-pantry-contents";
import { removePantryItemByName } from "@repo/database/queries/remove-pantry-item-by-name";
import * as schema from "@repo/database/schema";

const maintenanceDatabaseUrl =
  process.env.FOND_TEST_MAINTENANCE_DATABASE_URL ??
  "postgresql://fond:fond@127.0.0.1:5432/postgres";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "migrations");

interface TestDatabase {
  readonly databaseName: string;
  readonly databaseUrl: string;
  readonly sql: postgres.Sql;
}

let adminSql: postgres.Sql | undefined;
let testDatabase: TestDatabase | undefined;

const assertLocalDatabaseUrl = (connectionString: string) => {
  const url = new URL(connectionString);
  const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

  if (!localHosts.has(url.hostname)) {
    throw new Error("Refusing to run pantry integration tests against a non-local Postgres host.");
  }
};

const databaseUrlFor = (databaseName: string) => {
  const url = new URL(maintenanceDatabaseUrl);
  url.pathname = `/${databaseName}`;
  return url.toString();
};

const createTestSql = (connectionString: string) =>
  postgres(connectionString, { max: 1, connect_timeout: 3, idle_timeout: 1 });

const connectionCleanupErrorCodes = new Set(["CONNECTION_DESTROYED", "ECONNREFUSED"]);

const isConnectionCleanupError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  connectionCleanupErrorCodes.has(String(error.code));

const closeTestSql = async (sql: postgres.Sql) => {
  try {
    await sql.end({ timeout: 0 });
  } catch (error) {
    if (!isConnectionCleanupError(error)) {
      throw error;
    }
  }
};

const createIsolatedDatabase = async (): Promise<TestDatabase> => {
  assertLocalDatabaseUrl(maintenanceDatabaseUrl);

  const databaseName = `fond_test_${crypto.randomUUID().replaceAll("-", "_")}`;
  adminSql = createTestSql(maintenanceDatabaseUrl);

  await adminSql`create database ${adminSql(databaseName)}`;

  const databaseUrl = databaseUrlFor(databaseName);
  const sql = createTestSql(databaseUrl);

  return {
    databaseName,
    databaseUrl,
    sql,
  };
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

beforeEach(async () => {
  testDatabase = await createIsolatedDatabase();
  await applyMigrations(testDatabase.sql);
});

afterEach(async () => {
  const database = testDatabase;
  testDatabase = undefined;

  if (database) {
    await closeTestSql(database.sql);
  }

  if (adminSql) {
    if (database) {
      await adminSql`drop database if exists ${adminSql(database.databaseName)} with (force)`;
    }

    await closeTestSql(adminSql);
    adminSql = undefined;
  }
});

describe("pantry migrations", () => {
  test("create pantry tables that require confidence between zero and one", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;

    let constraintError: unknown;

    try {
      await testDatabase.sql`
        insert into pantry_items (
          household_id,
          name,
          normalized_name,
          confidence,
          source,
          event_time,
          correlation_id
        )
        values (
          ${householdId},
          ${"Milk"},
          ${"milk"},
          ${1.01},
          ${"manual"},
          ${new Date("2026-05-05T12:00:00.000Z")},
          ${"corr-schema"}
        )
      `;
    } catch (error) {
      constraintError = error;
    }

    expect(constraintError).toBeDefined();
    expect((constraintError as { code?: string } | undefined)?.code).toBe("23514");
    expect((constraintError as { constraint_name?: string } | undefined)?.constraint_name).toBe(
      "pantry_items_confidence_range",
    );
  });
});

describe("createPantryItem", () => {
  test("persists estimated expiration from category shelf-life input and lists freshness data", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });

    const item = await createPantryItem(db, {
      householdId,
      name: "Spinach",
      normalizedName: "spinach",
      category: "produce.leafy",
      quantityEstimate: "1 bag",
      confidence: 1,
      source: "cli",
      eventTime: new Date("2026-05-01T00:00:00.000Z"),
      estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
      correlationId: "corr-freshness-create",
    });

    const contents = await listPantryContents(db, { householdId });

    expect(item.estimatedExpirationAt?.toISOString()).toBe("2026-05-06T00:00:00.000Z");
    expect(contents).toHaveLength(1);
    expect(contents[0]).toMatchObject({
      id: item.id,
      category: "produce.leafy",
      quantityEstimate: "1 bag",
      estimatedExpirationAt: new Date("2026-05-06T00:00:00.000Z"),
    });
  });

  test("persists current item state and an audit event with provenance", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    const eventTime = new Date("2026-05-05T12:00:00.000Z");

    const item = await createPantryItem(db, {
      householdId,
      name: "Milk",
      normalizedName: "milk",
      category: "dairy",
      quantityEstimate: "1 carton",
      confidence: 0.82,
      source: "manual",
      eventTime,
      correlationId: "corr-create",
      interactionId: "interaction-create",
    });

    expect(item).toMatchObject({
      householdId,
      name: "Milk",
      normalizedName: "milk",
      category: "dairy",
      quantityEstimate: "1 carton",
      confidence: 0.82,
      source: "manual",
      eventTime,
      correlationId: "corr-create",
      interactionId: "interaction-create",
    });
    expect(item.id).toBeString();
    expect(item.insertedAt).toBeInstanceOf(Date);

    const events = await db
      .select({
        householdId: schema.pantryItemEvents.householdId,
        itemId: schema.pantryItemEvents.itemId,
        eventType: schema.pantryItemEvents.eventType,
        name: schema.pantryItemEvents.name,
        normalizedName: schema.pantryItemEvents.normalizedName,
        category: schema.pantryItemEvents.category,
        quantityEstimate: schema.pantryItemEvents.quantityEstimate,
        confidence: schema.pantryItemEvents.confidence,
        source: schema.pantryItemEvents.source,
        eventTime: schema.pantryItemEvents.eventTime,
        correlationId: schema.pantryItemEvents.correlationId,
        interactionId: schema.pantryItemEvents.interactionId,
      })
      .from(schema.pantryItemEvents)
      .where(eq(schema.pantryItemEvents.itemId, item.id));

    expect(events).toEqual([
      {
        householdId,
        itemId: item.id,
        eventType: "pantry.item.created",
        name: "Milk",
        normalizedName: "milk",
        category: "dairy",
        quantityEstimate: "1 carton",
        confidence: 0.82,
        source: "manual",
        eventTime,
        correlationId: "corr-create",
        interactionId: "interaction-create",
      },
    ]);
  });

  test("allows re-adding the same normalized name after a pantry item was marked out", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    const createdAt = new Date("2026-05-05T12:00:00.000Z");
    const removedAt = new Date("2026-05-06T12:00:00.000Z");
    const readdedAt = new Date("2026-05-07T12:00:00.000Z");

    const first = await createPantryItem(db, {
      householdId,
      name: "Milk",
      normalizedName: "milk",
      confidence: 1,
      source: "manual",
      eventTime: createdAt,
      correlationId: "corr-add-remove-add-first",
    });
    await removePantryItemByName(db, {
      householdId,
      normalizedName: "milk",
      eventTime: removedAt,
      correlationId: "corr-add-remove-add-remove",
      source: "cli",
    });

    const second = await createPantryItem(db, {
      householdId,
      name: "Milk",
      normalizedName: "milk",
      confidence: 1,
      source: "manual",
      eventTime: readdedAt,
      correlationId: "corr-add-remove-add-second",
    });
    const contents = await listPantryContents(db, { householdId });
    const [{ count }] = await testDatabase.sql<[{ count: string }]>`
      select count(*)::text as count from pantry_items where household_id = ${householdId}
    `;

    expect(second.id).not.toBe(first.id);
    expect(contents.map((item) => item.id)).toEqual([second.id]);
    expect(Number(count)).toBe(2);
  });
});

describe("listPantryContents", () => {
  test("returns pantry items only for the requested household", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const households = await testDatabase.sql<
      [{ householdId: string }, { householdId: string }]
    >`insert into households (name) values (${"Kitchen A"}), (${"Kitchen B"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    const eventTime = new Date("2026-05-05T12:00:00.000Z");

    await createPantryItem(db, {
      householdId: households[0].householdId,
      name: "Milk",
      normalizedName: "milk",
      category: "dairy",
      quantityEstimate: "1 carton",
      confidence: 0.82,
      source: "manual",
      eventTime,
      correlationId: "corr-list-a",
    });
    await createPantryItem(db, {
      householdId: households[0].householdId,
      name: "Apples",
      normalizedName: "apples",
      category: "produce",
      quantityEstimate: "4",
      confidence: 0.9,
      source: "manual",
      eventTime,
      correlationId: "corr-list-b",
    });
    await createPantryItem(db, {
      householdId: households[1].householdId,
      name: "Milk",
      normalizedName: "milk",
      category: "dairy",
      quantityEstimate: "2 cartons",
      confidence: 0.77,
      source: "manual",
      eventTime,
      correlationId: "corr-list-other",
    });

    const contents = await listPantryContents(db, {
      householdId: households[0].householdId,
    });

    expect(contents.map((item) => item.normalizedName)).toEqual(["apples", "milk"]);
    expect(contents.every((item) => item.householdId === households[0].householdId)).toBe(true);
  });

  test("does not return pantry items that were marked out", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    const eventTime = new Date("2026-05-05T12:00:00.000Z");
    const removedAt = new Date("2026-05-06T12:00:00.000Z");

    const item = await createPantryItem(db, {
      householdId,
      name: "Milk",
      normalizedName: "milk",
      category: "dairy",
      quantityEstimate: "1 carton",
      confidence: 0.82,
      source: "manual",
      eventTime,
      correlationId: "corr-remove-create",
    });

    const removal = await removePantryItemByName(db, {
      householdId,
      normalizedName: "milk",
      eventTime: removedAt,
      correlationId: "corr-remove",
      interactionId: "interaction-remove",
      source: "cli",
    });
    const contents = await listPantryContents(db, { householdId });
    const events = await db
      .select({
        itemId: schema.pantryItemEvents.itemId,
        eventType: schema.pantryItemEvents.eventType,
        name: schema.pantryItemEvents.name,
        normalizedName: schema.pantryItemEvents.normalizedName,
        source: schema.pantryItemEvents.source,
        eventTime: schema.pantryItemEvents.eventTime,
        correlationId: schema.pantryItemEvents.correlationId,
        interactionId: schema.pantryItemEvents.interactionId,
      })
      .from(schema.pantryItemEvents)
      .where(eq(schema.pantryItemEvents.itemId, item.id));

    expect(removal).toMatchObject({
      removed: true,
      item: {
        id: item.id,
        removedAt,
        removedCorrelationId: "corr-remove",
      },
    });
    expect(contents).toEqual([]);
    expect(events.map((event) => event.eventType)).toEqual([
      "pantry.item.created",
      "pantry.item.removed",
    ]);
    expect(events[1]).toMatchObject({
      itemId: item.id,
      name: "Milk",
      normalizedName: "milk",
      source: "cli",
      eventTime: removedAt,
      correlationId: "corr-remove",
      interactionId: "interaction-remove",
    });
  });
});

describe("consumePantryItemByName", () => {
  test("marks a used item out and appends a semantic consumed event without changing quantity", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    const created = await createPantryItem(db, {
      householdId,
      name: "Chicken thighs",
      normalizedName: "chicken thighs",
      category: "protein",
      quantityEstimate: "2 lb",
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      correlationId: "corr-consume-create",
    });

    const { consumePantryItemByName } =
      await import("@repo/database/queries/consume-pantry-item-by-name");
    const result = await consumePantryItemByName(db, {
      householdId,
      normalizedName: "chicken thighs",
      reason: "used",
      source: "cli",
      eventTime: new Date("2026-05-06T12:00:00.000Z"),
      correlationId: "corr-consume-used",
      interactionId: "interaction-used",
    });
    const contents = await listPantryContents(db, { householdId });
    const events = await db
      .select({
        eventType: schema.pantryItemEvents.eventType,
        quantityEstimate: schema.pantryItemEvents.quantityEstimate,
        correlationId: schema.pantryItemEvents.correlationId,
        interactionId: schema.pantryItemEvents.interactionId,
      })
      .from(schema.pantryItemEvents)
      .where(eq(schema.pantryItemEvents.itemId, created.id));

    expect(result).toMatchObject({
      consumed: true,
      item: { id: created.id, quantityEstimate: "2 lb", removedCorrelationId: "corr-consume-used" },
    });
    expect(contents).toEqual([]);
    expect(events).toEqual([
      {
        eventType: "pantry.item.created",
        quantityEstimate: "2 lb",
        correlationId: "corr-consume-create",
        interactionId: null,
      },
      {
        eventType: "pantry.item.consumed",
        quantityEstimate: "2 lb",
        correlationId: "corr-consume-used",
        interactionId: "interaction-used",
      },
    ]);
  });

  test("uses discarded semantics and does not match already removed rows", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const households = await testDatabase.sql<
      [{ householdId: string }, { householdId: string }]
    >`insert into households (name) values (${"Kitchen A"}), (${"Kitchen B"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    await createPantryItem(db, {
      householdId: households[0].householdId,
      name: "Spinach",
      normalizedName: "spinach",
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      correlationId: "corr-discard-a-create",
    });
    const other = await createPantryItem(db, {
      householdId: households[1].householdId,
      name: "Spinach",
      normalizedName: "spinach",
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      correlationId: "corr-discard-b-create",
    });

    const { consumePantryItemByName } =
      await import("@repo/database/queries/consume-pantry-item-by-name");
    const first = await consumePantryItemByName(db, {
      householdId: households[0].householdId,
      normalizedName: "spinach",
      reason: "discarded",
      source: "cli",
      eventTime: new Date("2026-05-06T12:00:00.000Z"),
      correlationId: "corr-discard-a",
    });
    const second = await consumePantryItemByName(db, {
      householdId: households[0].householdId,
      normalizedName: "spinach",
      reason: "discarded",
      source: "cli",
      eventTime: new Date("2026-05-06T13:00:00.000Z"),
      correlationId: "corr-discard-a-again",
    });
    const householdBContents = await listPantryContents(db, {
      householdId: households[1].householdId,
    });
    const discardedEvents = await db
      .select({ eventType: schema.pantryItemEvents.eventType })
      .from(schema.pantryItemEvents)
      .where(eq(schema.pantryItemEvents.correlationId, "corr-discard-a"));

    expect(first.consumed).toBe(true);
    expect(second).toEqual({ consumed: false, item: null });
    expect(householdBContents.map((item) => item.id)).toEqual([other.id]);
    expect(discardedEvents).toEqual([{ eventType: "pantry.item.discarded" }]);
  });

  test("replays successful idempotent consume without appending another semantic event", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    await createPantryItem(db, {
      householdId,
      name: "Yogurt",
      normalizedName: "yogurt",
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      correlationId: "corr-consume-idem-create",
    });
    const { consumeIdempotentPantryItemByName } =
      await import("@repo/database/queries/consume-pantry-item-by-name");
    const input = {
      actionName: "pantry.item.consume",
      actorId: "user-1",
      householdId,
      idempotencyKey: "idem-consume-success",
      requestFingerprint: JSON.stringify({
        name: "yogurt",
        reason: "used",
        source: "cli",
        eventTime: "2026-05-06T12:00:00.000Z",
        interactionId: null,
      }),
      normalizedName: "yogurt",
      reason: "used" as const,
      source: "cli",
      eventTime: new Date("2026-05-06T12:00:00.000Z"),
      correlationId: "corr-consume-idem-first",
    };

    const first = await consumeIdempotentPantryItemByName(db, input);
    const second = await consumeIdempotentPantryItemByName(db, input);
    const [{ eventCount }] = await testDatabase.sql<[{ eventCount: string }]>`
      select count(*)::text as "eventCount"
      from pantry_item_events
      where household_id = ${householdId}
        and event_type = 'pantry.item.consumed'
    `;

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.result).toEqual(first.result);
    expect(Number(eventCount)).toBe(1);
  });

  test("rejects changed payload for a used consume idempotency key without appending another semantic event", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    await createPantryItem(db, {
      householdId,
      name: "Yogurt",
      normalizedName: "yogurt",
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      correlationId: "corr-consume-conflict-create",
    });
    const { consumeIdempotentPantryItemByName } =
      await import("@repo/database/queries/consume-pantry-item-by-name");
    const input = {
      actionName: "pantry.item.consume",
      actorId: "user-1",
      householdId,
      idempotencyKey: "idem-consume-conflict",
      requestFingerprint: JSON.stringify({
        name: "yogurt",
        reason: "used",
        source: "cli",
        eventTime: "2026-05-06T12:00:00.000Z",
        interactionId: null,
      }),
      normalizedName: "yogurt",
      reason: "used" as const,
      source: "cli",
      eventTime: new Date("2026-05-06T12:00:00.000Z"),
      correlationId: "corr-consume-conflict-first",
    };

    const first = await consumeIdempotentPantryItemByName(db, input);
    await expect(
      consumeIdempotentPantryItemByName(db, {
        ...input,
        requestFingerprint: JSON.stringify({
          name: "yogurt",
          reason: "discarded",
          source: "cli",
          eventTime: "2026-05-06T12:00:00.000Z",
          interactionId: null,
        }),
        reason: "discarded" as const,
        correlationId: "corr-consume-conflict-second",
      }),
    ).rejects.toBeInstanceOf(ConsumeIdempotencyFingerprintMismatchError);
    const [{ eventCount }] = await testDatabase.sql<[{ eventCount: string }]>`
      select count(*)::text as "eventCount"
      from pantry_item_events
      where household_id = ${householdId}
        and event_type in ('pantry.item.consumed', 'pantry.item.discarded')
    `;

    expect(first).toMatchObject({ result: { consumed: true }, replayed: false });
    expect(Number(eventCount)).toBe(1);
  });

  test("missing item is a harmless idempotent no-op without semantic events", async () => {
    if (!testDatabase) {
      throw new Error("Test database was not initialized.");
    }

    const [{ householdId }] = await testDatabase.sql<
      [{ householdId: string }]
    >`insert into households (name) values (${"Kitchen"}) returning id as "householdId"`;
    const db = drizzle(testDatabase.sql, { schema });
    const { consumeIdempotentPantryItemByName } =
      await import("@repo/database/queries/consume-pantry-item-by-name");
    const input = {
      actionName: "pantry.item.consume",
      actorId: "user-1",
      householdId,
      idempotencyKey: "idem-missing-consume",
      requestFingerprint: JSON.stringify({ name: "mystery sauce", reason: "used", source: "cli" }),
      normalizedName: "mystery sauce",
      reason: "used" as const,
      source: "cli",
      eventTime: new Date("2026-05-06T12:00:00.000Z"),
      correlationId: "corr-missing-consume",
    };

    const first = await consumeIdempotentPantryItemByName(db, input);
    const second = await consumeIdempotentPantryItemByName(db, input);
    const [{ eventCount }] = await testDatabase.sql<[{ eventCount: string }]>`
      select count(*)::text as "eventCount" from pantry_item_events where household_id = ${householdId}
    `;

    expect(first).toEqual({ result: { consumed: false, item: null }, replayed: false });
    expect(second).toEqual({ result: { consumed: false, item: null }, replayed: true });
    expect(Number(eventCount)).toBe(0);
  });
});
