import { describe, expect, test } from "bun:test";
import { Effect, Exit } from "effect";

import { createOtelActionTracer } from "@repo/observability/services/create-otel-action-tracer";

describe("otel action tracer", () => {
  test("preserves successful effect output", async () => {
    const tracer = createOtelActionTracer();

    await expect(
      Effect.runPromise(
        tracer.span(
          "test.action",
          Effect.succeed({
            ok: true,
          }),
          {
            "action.kind": "atomic",
          },
        ),
      ),
    ).resolves.toEqual({
      ok: true,
    });
  });

  test("preserves effect failures", async () => {
    const tracer = createOtelActionTracer();
    const exit = await Effect.runPromiseExit(tracer.span("test.action", Effect.fail("failed")));

    expect(Exit.isFailure(exit)).toBe(true);
  });
});
