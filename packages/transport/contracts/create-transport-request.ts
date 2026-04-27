import type {
  TransportCookies,
  TransportHeaders,
  TransportQuery,
  TransportRequest,
  TransportRequestContext,
} from "@repo/transport/contracts/transport-request";

export interface CreateTransportRequestInput<Body = unknown> {
  readonly method: TransportRequest<Body>["method"];
  readonly path: TransportRequest<Body>["path"];
  readonly headers?: TransportHeaders;
  readonly cookies?: TransportCookies;
  readonly query?: TransportQuery;
  readonly body?: Body;
  readonly ipAddress?: string;
  readonly userAgent?: string;
  readonly context: TransportRequestContext;
}

export const createTransportRequest = <Body = unknown>(
  input: CreateTransportRequestInput<Body>,
): TransportRequest<Body> => ({
  method: input.method,
  path: input.path,
  headers: input.headers ?? {},
  cookies: input.cookies ?? {},
  query: input.query ?? {},
  ...(input.body === undefined ? {} : { body: input.body }),
  ...(input.ipAddress === undefined ? {} : { ipAddress: input.ipAddress }),
  ...(input.userAgent === undefined ? {} : { userAgent: input.userAgent }),
  context: input.context,
});
