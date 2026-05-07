import { Effect } from "effect";

import { createLocalSessionResolveAuth } from "@repo/auth/adapters/create-local-session-resolve-auth";
import { createDatabaseClient } from "@repo/database/client";
import { findActiveLocalSession } from "@repo/database/queries/find-active-local-session";
import type { ResolveAuth } from "@repo/auth/services/resolve-auth";
import type { StartedOtel } from "@repo/observability/contracts/otel-config";
import type { StructuredLogger } from "@repo/observability/contracts/structured-log";
import { createConsoleStructuredLogger } from "@repo/observability/services/create-console-structured-logger";
import type { ActionTracer } from "@repo/runtime/contracts/action-context";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import { createHonoApiApp } from "@/http/create-hono-api-app";

export const appKind = "app" as const;

export interface StartApiServerInput {
  readonly allowLocalDevAuth?: boolean;
  readonly host?: string;
  readonly logger: StructuredLogger;
  readonly otel?: StartedOtel;
  readonly port: number;
  readonly resolveAuth?: ResolveAuth;
  readonly tracer: ActionTracer;
}

const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

const resolveServerAuth = (input: StartApiServerInput): ResolveAuth => {
  if (input.resolveAuth) {
    return input.resolveAuth;
  }

  if (!input.allowLocalDevAuth) {
    throw new Error("API auth resolver is required for reachable server starts.");
  }

  const host = input.host ?? "127.0.0.1";
  if (!localHosts.has(host)) {
    throw new Error("Dev API auth may only bind to a local host.");
  }

  return createLocalSessionResolveAuth({
    findActiveSession: () =>
      Effect.tryPromise({
        try: async () => {
          const client = createDatabaseClient({ maxConnections: 1 });
          try {
            return await findActiveLocalSession(client.db);
          } finally {
            await client.close();
          }
        },
        catch: (cause) => cause,
      }),
  });
};

export const startApiServer = (input: StartApiServerInput) => {
  const host = input.host ?? "127.0.0.1";
  const app = createHonoApiApp({
    logger: input.logger,
    resolveAuth: resolveServerAuth(input),
    tracer: input.tracer,
  });
  const server = Bun.serve({
    hostname: host,
    port: input.port,
    fetch: app.fetch,
  });

  input.logger.info("api.server.started", {
    host,
    port: server.port,
  });

  return {
    server,
    shutdown: async (signal: string) => {
      input.logger.info("api.server.stopping", {
        signal,
      });

      server.stop(true);
      await input.otel?.shutdown();
    },
  };
};

if (import.meta.main) {
  const logger = createConsoleStructuredLogger();
  const apiServer = startApiServer({
    allowLocalDevAuth: process.env.FOND_API_ALLOW_LOCAL_DEV_AUTH === "1",
    host: process.env.HOST ?? "127.0.0.1",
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
