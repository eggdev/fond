import type { ResolveAuth } from "@repo/auth/services/resolve-auth";
import type { StructuredLogger } from "@repo/observability/contracts/structured-log";
import type { ActionTracer } from "@repo/runtime/contracts/action-context";
import type { TransportPathParams } from "@repo/transport/contracts/transport-path-params";
import type {
  TransportMethod,
  TransportRequest,
} from "@repo/transport/contracts/transport-request";
import type { TransportResponse } from "@repo/transport/contracts/transport-response";

export interface ApiRouteHandleOptions {
  readonly logger: StructuredLogger;
  readonly pathParams: TransportPathParams;
  readonly resolveAuth: ResolveAuth;
  readonly tracer: ActionTracer;
}

export interface ApiRoute {
  readonly method: TransportMethod;
  readonly path: string;
  readonly handle: (
    request: TransportRequest,
    options: ApiRouteHandleOptions,
  ) => Promise<TransportResponse>;
}
