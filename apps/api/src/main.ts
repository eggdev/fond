import type { StartedOtel } from "@repo/observability/contracts/otel-config";
import type { StructuredLogger } from "@repo/observability/contracts/structured-log";
import { createConsoleStructuredLogger } from "@repo/observability/services/create-console-structured-logger";
import type { ActionTracer } from "@repo/runtime/contracts/action-context";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import { createHonoApiApp } from "@/http/create-hono-api-app";

export const appKind = "app" as const;

export interface StartApiServerInput {
  readonly logger: StructuredLogger;
  readonly otel?: StartedOtel;
  readonly port: number;
  readonly tracer: ActionTracer;
}

export const startApiServer = ({ logger, otel, port, tracer }: StartApiServerInput) => {
  const app = createHonoApiApp({ logger, tracer });
  const server = Bun.serve({
    port,
    fetch: app.fetch,
  });

  logger.info("api.server.started", {
    port: server.port,
  });

  return {
    server,
    shutdown: async (signal: string) => {
      logger.info("api.server.stopping", {
        signal,
      });

      server.stop(true);
      await otel?.shutdown();
    },
  };
};

if (import.meta.main) {
  const logger = createConsoleStructuredLogger();
  const apiServer = startApiServer({
    logger,
    port: Number(process.env.PORT ?? 3000),
    tracer: createActionTracer().tracer,
  });

  process.on("SIGINT", () => {
    void apiServer.shutdown("SIGINT").then(() => process.exit(0));
  });
  process.on("SIGTERM", () => {
    void apiServer.shutdown("SIGTERM").then(() => process.exit(0));
  });
}
