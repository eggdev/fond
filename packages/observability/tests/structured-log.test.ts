import { describe, expect, test } from "bun:test";

import { createMemoryStructuredLogger } from "@repo/observability/services/create-memory-structured-logger";

describe("structured logger", () => {
  test("records structured log entries with stable timestamps", () => {
    const { entries, logger } = createMemoryStructuredLogger({
      now: () => new Date("2026-04-24T00:00:00.000Z"),
    });

    logger.info("test.started", {
      requestId: "request-1",
    });
    logger.error("test.failed");

    expect(entries).toEqual([
      {
        level: "info",
        message: "test.started",
        timestamp: "2026-04-24T00:00:00.000Z",
        details: {
          requestId: "request-1",
        },
      },
      {
        level: "error",
        message: "test.failed",
        timestamp: "2026-04-24T00:00:00.000Z",
      },
    ]);
  });
});
