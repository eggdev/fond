import { describe, mock, test } from "bun:test";

mock.module("@repo/database/client", () => ({
  createDatabaseClient: () => ({ execute: () => [] }),
}));

describe("bad domain test", () => {
  test("mocks database behavior", () => {});
});
