import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { pantryCookableBrief } from "@repo/pantry/actions/pantry-cookable-brief";
import type { PantryCookableBriefInput } from "@repo/pantry/contracts/pantry-cookable-brief-input";
import type { PantryCookableBriefResult } from "@repo/pantry/contracts/pantry-cookable-brief-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type PantryCookableBriefRouteAction<Output, Error> = ActionDefinition<
  "pantry.cookable.brief",
  PantryCookableBriefInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreatePantryCookableBriefRouteOptions<
  Output = PantryCookableBriefResult,
  Error = unknown,
> {
  readonly action?: PantryCookableBriefRouteAction<Output, Error>;
}

const firstQueryValue = (value: TransportQueryValue | undefined): string | undefined =>
  typeof value === "string" ? value : value?.[0];

const assertSingleQueryValue = (
  value: TransportQueryValue | undefined,
  name: "limit" | "includeRisky",
) => {
  if (Array.isArray(value) && value.length > 1) {
    throw createTransportInputError({
      code: "transport.query.invalid",
      source: "query",
      title: "Invalid query parameters.",
      issues: [
        {
          code: "duplicate_query_value",
          message: `${name} may be specified only once.`,
          path: [name],
          source: "query",
        },
      ],
    });
  }
};

const invalidQuery = (name: "limit" | "includeRisky", code: string, message: string) =>
  createTransportInputError({
    code: "transport.query.invalid",
    source: "query",
    title: "Invalid query parameters.",
    issues: [
      {
        code,
        message,
        path: [name],
        source: "query",
      },
    ],
  });

const optionalLimit = (value: TransportQueryValue | undefined): number | undefined => {
  assertSingleQueryValue(value, "limit");
  const first = firstQueryValue(value)?.trim();

  if (!first) {
    return undefined;
  }

  if (!/^\d+$/.test(first)) {
    throw invalidQuery("limit", "invalid_number", "limit must be a positive integer.");
  }

  const limit = Number(first);
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw invalidQuery("limit", "invalid_number", "limit must be a positive integer.");
  }

  return limit;
};

const optionalBoolean = (value: TransportQueryValue | undefined): boolean | undefined => {
  assertSingleQueryValue(value, "includeRisky");
  const first = firstQueryValue(value)?.trim();

  if (!first) {
    return undefined;
  }

  if (first === "true") {
    return true;
  }
  if (first === "false") {
    return false;
  }

  throw invalidQuery("includeRisky", "invalid_boolean", "includeRisky must be true or false.");
};

const loadPantryCookableBriefInput = (
  query: Record<string, TransportQueryValue>,
): PantryCookableBriefInput => ({
  includeRisky: optionalBoolean(query.includeRisky),
  limit: optionalLimit(query.limit),
});

export const createPantryCookableBriefRoute = <Output = PantryCookableBriefResult, Error = unknown>(
  options: CreatePantryCookableBriefRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? pantryCookableBrief) as PantryCookableBriefRouteAction<
    Output,
    Error
  >;

  return {
    method: "GET",
    path: "/pantry/cookable/brief",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadPantryCookableBriefInput(request.query),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });

      return createTransportResponse({
        status: 200,
        body: result,
      });
    },
  };
};

export const pantryCookableBriefRoute = createPantryCookableBriefRoute();
