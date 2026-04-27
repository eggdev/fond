import { describe, expect, test } from "bun:test";
import { createDatabaseClient } from "@repo/database/client";

describe("createDatabaseClient", () => {
  test("throws when no connection string is provided and DATABASE_URL is unset", () => {
    const saved = process.env.DATABASE_URL;
    try {
      delete process.env.DATABASE_URL;
      expect(() => createDatabaseClient()).toThrow("Database connection string is required");
    } finally {
      if (saved !== undefined) {
        process.env.DATABASE_URL = saved;
      }
    }
  });

  test("returns a client with db and close when connection string is provided", () => {
    // postgres.js defers actual connection until the first query, so this
    // creates the client without needing a live database.
    const client = createDatabaseClient({
      connectionString: "postgresql://test:test@localhost:5432/test",
    });

    expect(client).toHaveProperty("db");
    expect(client).toHaveProperty("close");
    expect(typeof client.close).toBe("function");

    // Clean up the idle connection pool handle.
    client.close();
  });

  test("accepts custom pool options", () => {
    const client = createDatabaseClient({
      connectionString: "postgresql://test:test@localhost:5432/test",
      maxConnections: 5,
      idleTimeout: 30,
      connectTimeout: 15,
    });

    expect(client.db).toBeDefined();
    client.close();
  });
});
