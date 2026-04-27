import { createTransportProblemResponse } from "@repo/transport/contracts/create-transport-problem-response";
import type { TransportPathParams } from "@repo/transport/contracts/transport-path-params";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { withOtelSpan } from "@repo/observability/services/with-otel-span";

import type { ApiAdapterOptions } from "@/contracts/api-adapter-options";
import type { ApiRoute } from "@/contracts/api-route";
import { mapErrorToApiProblem } from "@/errors/map-error-to-api-problem";
import { toApiProblemResponse } from "@/errors/to-api-problem-response";
import { createHttpTransportRequest } from "@/http/create-http-transport-request";
import { toHttpResponse } from "@/http/to-http-response";
import { resolveApiAdapterOptions } from "@/runtime/resolve-api-adapter-options";

export interface HandleApiRouteRequestInput {
  readonly options?: ApiAdapterOptions;
  readonly pathParams?: TransportPathParams;
  readonly request: Request;
  readonly route?: ApiRoute;
}

const createNotFoundResponse = (transportRequest: TransportRequest) =>
  createTransportProblemResponse({
    correlationId: transportRequest.context.correlationId,
    instance: transportRequest.context.requestId,
    requestId: transportRequest.context.requestId,
    status: 404,
    problem: {
      category: "input",
      code: "api.route_not_found",
      detail: `No API route matches ${transportRequest.method} ${transportRequest.path}.`,
      retryable: false,
      severity: "error",
      title: "Route not found.",
    },
  });

export const handleApiRouteRequest = async ({
  options,
  pathParams = {},
  request,
  route,
}: HandleApiRouteRequestInput): Promise<Response> => {
  const { logger, resolveAuth, tracer } = resolveApiAdapterOptions(options);
  const requestUrl = new URL(request.url);

  return withOtelSpan({
    attributes: {
      "api.route": route?.path,
      "http.request.method": request.method,
      "url.path": requestUrl.pathname,
    },
    getSuccessAttributes: (response) => ({
      "http.response.status_code": response.status,
    }),
    instrumentationName: "harness.api",
    isErrorResult: (response) => response.status >= 500,
    name: route === undefined ? "api.request.not_found" : "api.request",
    run: async () => {
      let transportRequest: TransportRequest | undefined;
      const startedAtMs = performance.now();

      try {
        transportRequest = await createHttpTransportRequest(request, {
          parseBody: route !== undefined,
        });

        logger.info("api.request.started", {
          correlationId: transportRequest.context.correlationId,
          method: transportRequest.method,
          path: transportRequest.path,
          requestId: transportRequest.context.requestId,
          route: route?.path,
        });

        if (!route) {
          logger.warn("api.request.not_found", {
            correlationId: transportRequest.context.correlationId,
            durationMs: Math.max(0, performance.now() - startedAtMs),
            method: transportRequest.method,
            path: transportRequest.path,
            requestId: transportRequest.context.requestId,
            status: 404,
          });

          return toHttpResponse(createNotFoundResponse(transportRequest));
        }

        const response = await route.handle(transportRequest, {
          logger,
          pathParams,
          resolveAuth,
          tracer,
        });

        logger.info("api.request.succeeded", {
          correlationId: transportRequest.context.correlationId,
          durationMs: Math.max(0, performance.now() - startedAtMs),
          method: transportRequest.method,
          path: transportRequest.path,
          requestId: transportRequest.context.requestId,
          route: route.path,
          status: response.status,
        });

        return toHttpResponse(response);
      } catch (error) {
        const mapping = mapErrorToApiProblem(error, {
          durationMs: Math.max(0, performance.now() - startedAtMs),
          logger,
          request: transportRequest,
        });

        return toHttpResponse(toApiProblemResponse(mapping, transportRequest));
      }
    },
  });
};
