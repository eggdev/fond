import type { ResolveAuth } from "@repo/auth/services/resolve-auth";
import type { StructuredLogger } from "@repo/observability/contracts/structured-log";
import type { ActionTracer } from "@repo/runtime/contracts/action-context";

export interface ApiAdapterOptions {
  readonly allowDevAuth?: boolean;
  readonly logger?: StructuredLogger;
  readonly resolveAuth?: ResolveAuth;
  readonly tracer?: ActionTracer;
}

export interface ResolvedApiAdapterOptions {
  readonly logger: StructuredLogger;
  readonly resolveAuth: ResolveAuth;
  readonly tracer: ActionTracer;
}
