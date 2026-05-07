import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { pantryContentsList } from "@repo/pantry/actions/pantry-contents-list";
import {
  pantryContentsListAttentionFilters,
  type PantryContentsListAttentionFilter,
  type PantryContentsListInput,
} from "@repo/pantry/contracts/pantry-contents-list-input";
import type { PantryContentsListResult } from "@repo/pantry/contracts/pantry-contents-list-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type PantryContentsListRouteAction<Output, Error> = ActionDefinition<
  "pantry.contents.list",
  PantryContentsListInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreatePantryContentsListRouteOptions<
  Output = PantryContentsListResult,
  Error = unknown,
> {
  readonly action?: PantryContentsListRouteAction<Output, Error>;
}

const attentionFilters = new Set<string>(pantryContentsListAttentionFilters);

const firstQueryValue = (value: TransportQueryValue | undefined): string | undefined =>
  typeof value === "string" ? value : value?.[0];

const optionalQueryString = (
  value: TransportQueryValue | undefined,
  name: "category" | "query",
): string | undefined => {
  const first = firstQueryValue(value)?.trim();

  if (!first) {
    return undefined;
  }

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

  return first;
};

const optionalAttentionFilter = (
  value: TransportQueryValue | undefined,
): PantryContentsListAttentionFilter | undefined => {
  const first = firstQueryValue(value)?.trim();

  if (!first) {
    return undefined;
  }

  if (Array.isArray(value) && value.length > 1) {
    throw createTransportInputError({
      code: "transport.query.invalid",
      source: "query",
      title: "Invalid query parameters.",
      issues: [
        {
          code: "duplicate_query_value",
          message: "attention may be specified only once.",
          path: ["attention"],
          source: "query",
        },
      ],
    });
  }

  if (!attentionFilters.has(first)) {
    throw createTransportInputError({
      code: "transport.query.invalid",
      source: "query",
      title: "Invalid query parameters.",
      issues: [
        {
          code: "invalid_enum_value",
          message: `attention must be one of: ${pantryContentsListAttentionFilters.join(", ")}.`,
          path: ["attention"],
          source: "query",
        },
      ],
    });
  }

  return first as PantryContentsListAttentionFilter;
};

const loadPantryContentsListInput = (
  query: Record<string, TransportQueryValue>,
): PantryContentsListInput => ({
  attention: optionalAttentionFilter(query.attention),
  category: optionalQueryString(query.category, "category"),
  query: optionalQueryString(query.query, "query"),
});

export const createPantryContentsListRoute = <Output = PantryContentsListResult, Error = unknown>(
  options: CreatePantryContentsListRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? pantryContentsList) as PantryContentsListRouteAction<
    Output,
    Error
  >;

  return {
    method: "GET",
    path: "/pantry/contents",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadPantryContentsListInput(request.query),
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

export const pantryContentsListRoute = createPantryContentsListRoute();
