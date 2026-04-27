import { createConsoleStructuredLogger } from "@repo/observability/services/create-console-structured-logger";
import { createOtelActionTracer } from "@repo/observability/services/create-otel-action-tracer";
import { createOtelConfigFromEnv } from "@repo/observability/services/create-otel-config";
import { startOtel } from "@repo/observability/services/start-otel";

export const createApiObservability = () => {
  const logger = createConsoleStructuredLogger();
  const otel = startOtel(
    createOtelConfigFromEnv(process.env, {
      defaultServiceName: "harness-api",
    }),
    { logger },
  );
  const tracer = createOtelActionTracer();

  return {
    logger,
    otel,
    tracer,
  };
};
