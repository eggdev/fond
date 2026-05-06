import { describe, expect, test } from "bun:test";

import { createMemoryStructuredLogger } from "@repo/observability/services/create-memory-structured-logger";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import { startApiServer } from "@/main";

describe("api server startup auth safety", () => {
  test("fails closed when a reachable server start has no explicit auth resolver", () => {
    const { logger } = createMemoryStructuredLogger();

    expect(() =>
      startApiServer({
        logger,
        port: 0,
        tracer: createActionTracer().tracer,
      }),
    ).toThrow("API auth resolver is required");
  });

  test("rejects explicit dev auth on non-local hosts", () => {
    const { logger } = createMemoryStructuredLogger();

    expect(() =>
      startApiServer({
        allowLocalDevAuth: true,
        host: "0.0.0.0",
        logger,
        port: 0,
        tracer: createActionTracer().tracer,
      }),
    ).toThrow("Dev API auth may only bind to a local host");
  });
});
