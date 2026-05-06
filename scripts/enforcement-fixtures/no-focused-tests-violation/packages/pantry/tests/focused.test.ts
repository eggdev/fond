import { describe, test } from "bun:test";

describe.only("focused suite", () => {
  test("should not be committed", () => {});
});

test.skip("skipped test should not be committed", () => {});
