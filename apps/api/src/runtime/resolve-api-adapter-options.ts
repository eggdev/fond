import { createDevResolveAuth } from "@repo/auth/adapters/create-dev-resolve-auth";
import { createMemoryStructuredLogger } from "@repo/observability/services/create-memory-structured-logger";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import type { ApiAdapterOptions, ResolvedApiAdapterOptions } from "@/contracts/api-adapter-options";

export const resolveApiAdapterOptions = (
  options: ApiAdapterOptions = {},
): ResolvedApiAdapterOptions => ({
  logger: options.logger ?? createMemoryStructuredLogger().logger,
  resolveAuth: options.resolveAuth ?? createDevResolveAuth(),
  tracer: options.tracer ?? createActionTracer().tracer,
});
