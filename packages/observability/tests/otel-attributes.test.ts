import { describe, expect, test } from "bun:test";

import { createOtelAttributes } from "@repo/observability/services/otel-attributes";

describe("otel attributes", () => {
  test("preserves primitive attributes and stringifies complex values", () => {
    expect(
      createOtelAttributes({
        booleanValue: true,
        complexValue: {
          nested: "value",
        },
        emptyValue: undefined,
        numberValue: 42,
        stringValue: "value",
      }),
    ).toEqual({
      booleanValue: true,
      complexValue: '{"nested":"value"}',
      numberValue: 42,
      stringValue: "value",
    });
  });
});
