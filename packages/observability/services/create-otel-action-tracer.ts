import { Cause, Effect, Exit } from "effect";
import { SpanStatusCode, trace } from "@opentelemetry/api";

import type { ActionTracer } from "@repo/runtime/contracts/action-context";
import {
  createOtelAttributes,
  createOtelException,
} from "@repo/observability/services/otel-attributes";

export interface CreateOtelActionTracerOptions {
  readonly instrumentationName?: string;
}

export const createOtelActionTracer = (
  options: CreateOtelActionTracerOptions = {},
): ActionTracer => {
  const tracer = trace.getTracer(options.instrumentationName ?? "harness.runtime.actions");

  return {
    span: <A, E, R>(
      name: string,
      effect: Effect.Effect<A, E, R>,
      attributes?: Record<string, unknown>,
    ) =>
      Effect.gen(function* () {
        const span = tracer.startSpan(name, {
          attributes: createOtelAttributes(attributes),
        });
        const startedAtMs = performance.now();
        const exit = yield* Effect.exit(effect);
        const durationMs = Math.max(0, performance.now() - startedAtMs);

        span.setAttribute("harness.duration_ms", durationMs);

        if (Exit.isSuccess(exit)) {
          span.setStatus({
            code: SpanStatusCode.OK,
          });
          span.end();
          return exit.value;
        }

        const cause = Cause.pretty(exit.cause);

        span.recordException(createOtelException(cause));
        span.setAttributes(
          createOtelAttributes({
            "effect.cause": cause,
          }),
        );
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: cause,
        });
        span.end();

        return yield* Effect.failCause(exit.cause);
      }),
  };
};
