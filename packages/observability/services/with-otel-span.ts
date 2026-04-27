import { context, SpanStatusCode, trace } from "@opentelemetry/api";
import type { Span } from "@opentelemetry/api";

import {
  createOtelAttributes,
  createOtelException,
} from "@repo/observability/services/otel-attributes";

export interface WithOtelSpanInput<T> {
  readonly attributes?: Readonly<Record<string, unknown>>;
  readonly getSuccessAttributes?: (result: T) => Readonly<Record<string, unknown>>;
  readonly instrumentationName?: string;
  readonly isErrorResult?: (result: T) => boolean;
  readonly name: string;
  readonly run: (span: Span) => Promise<T>;
}

export const withOtelSpan = async <T>({
  attributes,
  getSuccessAttributes,
  instrumentationName = "harness",
  isErrorResult,
  name,
  run,
}: WithOtelSpanInput<T>): Promise<T> => {
  const tracer = trace.getTracer(instrumentationName);
  const span = tracer.startSpan(name, {
    attributes: createOtelAttributes(attributes),
  });
  const startedAtMs = performance.now();

  return context.with(trace.setSpan(context.active(), span), async () => {
    try {
      const result = await run(span);
      const successAttributes = getSuccessAttributes?.(result);

      if (successAttributes) {
        span.setAttributes(createOtelAttributes(successAttributes));
      }

      span.setStatus({
        code: isErrorResult?.(result) ? SpanStatusCode.ERROR : SpanStatusCode.OK,
      });

      return result;
    } catch (error) {
      span.recordException(createOtelException(error));
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : undefined,
      });
      throw error;
    } finally {
      span.setAttribute("harness.duration_ms", Math.max(0, performance.now() - startedAtMs));
      span.end();
    }
  });
};
