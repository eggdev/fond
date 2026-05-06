import { createDevResolveAuth } from "@repo/auth/adapters/create-dev-resolve-auth";
import { createMemoryStructuredLogger } from "@repo/observability/services/create-memory-structured-logger";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import type { ApiAdapterOptions, ResolvedApiAdapterOptions } from "@/contracts/api-adapter-options";

export const resolveApiAdapterOptions = (
  options: ApiAdapterOptions = {},
): ResolvedApiAdapterOptions => {
  if (options.resolveAuth === undefined && options.allowDevAuth !== true) {
    throw new Error("API auth resolver is required.");
  }

  const resolveAuth =
    options.resolveAuth === undefined ? createDevResolveAuth() : options.resolveAuth;

  return {
    logger: options.logger ?? createMemoryStructuredLogger().logger,
    resolveAuth,
    tracer: options.tracer ?? createActionTracer().tracer,
  };
};
