import { createTransportRequest } from "@repo/transport/contracts/create-transport-request";
import type { TransportMethod } from "@repo/transport/contracts/transport-request";

import { parseCookies } from "@/http/parse-cookies";
import { parseHttpRequestBody } from "@/http/parse-http-request-body";

export interface CreateHttpTransportRequestOptions {
  readonly parseBody?: boolean;
}

export const createHttpTransportRequest = async (
  request: Request,
  options: CreateHttpTransportRequestOptions = {},
) => {
  const url = new URL(request.url);
  const body = options.parseBody === false ? undefined : await parseHttpRequestBody(request);
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const correlationId = request.headers.get("x-correlation-id") ?? requestId;

  return createTransportRequest({
    method: request.method as TransportMethod,
    path: url.pathname,
    headers: Object.fromEntries(request.headers.entries()),
    cookies: parseCookies(request.headers.get("cookie")),
    query: Object.fromEntries(
      Array.from(url.searchParams.keys()).map((key) => {
        const values = url.searchParams.getAll(key);
        return [key, values.length <= 1 ? (values[0] ?? "") : values];
      }),
    ),
    userAgent: request.headers.get("user-agent") ?? undefined,
    ...(body === undefined ? {} : { body }),
    context: {
      source: "apps/api/http",
      surface: "api",
      requestId,
      correlationId,
      causationId: request.headers.get("x-causation-id") ?? undefined,
      receivedAt: request.headers.get("x-received-at") ?? new Date().toISOString(),
    },
  });
};
