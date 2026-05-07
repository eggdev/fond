import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { recipesList } from "@repo/recipes/actions/recipes-list";
import type { RecipesListInput } from "@repo/recipes/contracts/recipes-list-input";
import type { RecipesListResult } from "@repo/recipes/contracts/recipes-list-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type RecipesListRouteAction<Output, Error> = ActionDefinition<
  "recipes.list",
  RecipesListInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateRecipesListRouteOptions<Output = RecipesListResult, Error = unknown> {
  readonly action?: RecipesListRouteAction<Output, Error>;
}

const maxLimit = 50;

const firstQueryValue = (value: TransportQueryValue | undefined): string | undefined =>
  typeof value === "string" ? value : value?.[0];

const invalidLimit = (code: string, message: string) =>
  createTransportInputError({
    code: "transport.query.invalid",
    source: "query",
    title: "Invalid query parameters.",
    issues: [
      {
        code,
        message,
        path: ["limit"],
        source: "query",
      },
    ],
  });

const assertSingleLimit = (value: TransportQueryValue | undefined) => {
  if (Array.isArray(value) && value.length > 1) {
    throw invalidLimit("duplicate_query_value", "limit may be specified only once.");
  }
};

const optionalLimit = (value: TransportQueryValue | undefined): number | undefined => {
  assertSingleLimit(value);
  const first = firstQueryValue(value)?.trim();
  if (!first) return undefined;

  if (!/^\d+$/.test(first)) {
    throw invalidLimit("invalid_number", `limit must be an integer between 1 and ${maxLimit}.`);
  }

  const limit = Number(first);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > maxLimit) {
    throw invalidLimit("invalid_number", `limit must be an integer between 1 and ${maxLimit}.`);
  }

  return limit;
};

const loadRecipesListInput = (query: Record<string, TransportQueryValue>): RecipesListInput => ({
  limit: optionalLimit(query.limit),
});

export const createRecipesListRoute = <Output = RecipesListResult, Error = unknown>(
  options: CreateRecipesListRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? recipesList) as RecipesListRouteAction<Output, Error>;
  return {
    method: "GET",
    path: "/recipes",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadRecipesListInput(request.query),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });
      return createTransportResponse({ status: 200, body: result });
    },
  };
};

export const recipesListRoute = createRecipesListRoute();
