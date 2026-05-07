import { registerProcessErrorHandlers } from "@repo/observability/services/register-process-error-handlers";

import { createApiObservability } from "@/observability/create-api-observability";

const observability = createApiObservability();
const { startApiServer } = await import("@/main");
const apiServer = startApiServer({
  allowLocalDevAuth: process.env.FOND_API_ALLOW_LOCAL_DEV_AUTH === "1",
  logger: observability.logger,
  otel: observability.otel,
  port: Number(process.env.PORT ?? 3000),
  tracer: observability.tracer,
});

let shutdownStarted = false;

const shutdownAndExit = async (signal: string, exitCode: number) => {
  if (shutdownStarted) {
    return;
  }

  shutdownStarted = true;
  errorHandlers.unregister();
  await apiServer.shutdown(signal);
  process.exit(exitCode);
};

const errorHandlers = registerProcessErrorHandlers({
  logger: observability.logger,
  onFatal: async () => {
    await shutdownAndExit("uncaughtException", 1);
  },
});

process.on("SIGINT", () => {
  void shutdownAndExit("SIGINT", 0);
});
process.on("SIGTERM", () => {
  void shutdownAndExit("SIGTERM", 0);
});
