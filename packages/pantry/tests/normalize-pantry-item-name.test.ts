import { describe, expect, test } from "bun:test";

import { normalizePantryItemName } from "@repo/pantry/domain/normalize-pantry-item-name";

describe("normalizePantryItemName", () => {
  test("uses trimmed lowercase text with collapsed whitespace as item identity", () => {
    expect(normalizePantryItemName("  Whole   Milk  ")).toBe("whole milk");
  });
});
