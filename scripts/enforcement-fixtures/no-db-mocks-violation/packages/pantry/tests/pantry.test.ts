import { describe, test, vi } from "bun:test";

vi.mock("@repo/database/client", () => ({
  createDatabaseClient: () => ({ execute: () => [] }),
}));

describe("bad domain test", () => {
  test("mocks database behavior", () => {});
});
