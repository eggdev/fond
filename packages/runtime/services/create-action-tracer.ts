import { Effect, Exit } from "effect";

import type { ActionSpanRecord, ActionTracer } from "@repo/runtime/contracts/action-context";

export const createActionTracer = (): {
  readonly spans: ActionSpanRecord[];
  readonly tracer: ActionTracer;
} => {
  const spans: ActionSpanRecord[] = [];

  return {
    spans,
    tracer: {
      span: <A, E, R>(
        name: string,
        effect: Effect.Effect<A, E, R>,
        attributes?: Record<string, unknown>,
      ) =>
        Effect.gen(function* () {
          const startedAt = new Date();
          const startedAtMs = performance.now();
          const exit = yield* Effect.exit(effect);
          const endedAt = new Date();

          spans.push({
            name,
            attributes,
            durationMs: Math.max(0, performance.now() - startedAtMs),
            endedAt: endedAt.toISOString(),
            startedAt: startedAt.toISOString(),
            status: Exit.isSuccess(exit) ? "succeeded" : "failed",
          });

          if (Exit.isSuccess(exit)) {
            return exit.value;
          }

          return yield* Effect.failCause(exit.cause);
        }),
    },
  };
};
