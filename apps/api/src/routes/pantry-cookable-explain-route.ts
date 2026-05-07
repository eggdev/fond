import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { pantryCookableExplain } from "@repo/pantry/actions/pantry-cookable-explain";
import type { PantryCookableExplainInput } from "@repo/pantry/contracts/pantry-cookable-explain-input";
import type { PantryCookableExplainResult } from "@repo/pantry/contracts/pantry-cookable-explain-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type PantryCookableExplainRouteAction<Output, Error> = ActionDefinition<
  "pantry.cookable.explain",
  PantryCookableExplainInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreatePantryCookableExplainRouteOptions<
  Output = PantryCookableExplainResult,
  Error = unknown,
> {
  readonly action?: PantryCookableExplainRouteAction<Output, Error>;
}

const firstQueryValue = (value: TransportQueryValue | undefined): string | undefined =>
  typeof value === "string" ? value : value?.[0];

const loadName = (value: TransportQueryValue | undefined): string => {
  if (Array.isArray(value) && value.length > 1) {
    throw createTransportInputError({
      code: "transport.query.invalid",
      source: "query",
      title: "Invalid query parameters.",
      issues: [
        {
          code: "duplicate_query_value",
          message: "name may be specified only once.",
          path: ["name"],
          source: "query",
        },
      ],
    });
  }

  const name = firstQueryValue(value)?.trim();
  if (!name) {
    throw createTransportInputError({
      code: "transport.query.invalid",
      source: "query",
      title: "Invalid query parameters.",
      issues: [
        {
          code: "missing_required_query_value",
          message: "name is required.",
          path: ["name"],
          source: "query",
        },
      ],
    });
  }

  return name;
};

const loadPantryCookableExplainInput = (
  query: Record<string, TransportQueryValue>,
): PantryCookableExplainInput => ({
  name: loadName(query.name),
});

export const createPantryCookableExplainRoute = <
  Output = PantryCookableExplainResult,
  Error = unknown,
>(
  options: CreatePantryCookableExplainRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? pantryCookableExplain) as PantryCookableExplainRouteAction<
    Output,
    Error
  >;

  return {
    method: "GET",
    path: "/pantry/cookable/explain",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadPantryCookableExplainInput(request.query),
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

export const pantryCookableExplainRoute = createPantryCookableExplainRoute();
