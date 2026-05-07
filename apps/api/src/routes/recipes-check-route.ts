import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { recipesCheck } from "@repo/recipes/actions/recipes-check";
import type { RecipesCheckInput } from "@repo/recipes/contracts/recipes-check-input";
import type { RecipesCheckResult } from "@repo/recipes/contracts/recipes-check-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type RecipesCheckRouteAction<Output, Error> = ActionDefinition<
  "recipes.check",
  RecipesCheckInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateRecipesCheckRouteOptions<Output = RecipesCheckResult, Error = unknown> {
  readonly action?: RecipesCheckRouteAction<Output, Error>;
}

const firstQueryValue = (value: TransportQueryValue | undefined): string | undefined =>
  typeof value === "string" ? value : value?.[0];

const invalidName = (code: string, message: string) =>
  createTransportInputError({
    code: "transport.query.invalid",
    source: "query",
    title: "Invalid query parameters.",
    issues: [
      {
        code,
        message,
        path: ["name"],
        source: "query",
      },
    ],
  });

const requiredSingleName = (value: TransportQueryValue | undefined): string => {
  if (Array.isArray(value) && value.length > 1) {
    throw invalidName("duplicate_query_value", "name may be specified only once.");
  }
  const name = firstQueryValue(value)?.trim().replace(/\s+/g, " ");
  if (!name) {
    throw invalidName("required_query_value", "name is required.");
  }
  return name;
};

const loadRecipesCheckInput = (query: Record<string, TransportQueryValue>): RecipesCheckInput => ({
  name: requiredSingleName(query.name),
});

export const createRecipesCheckRoute = <Output = RecipesCheckResult, Error = unknown>(
  options: CreateRecipesCheckRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? recipesCheck) as RecipesCheckRouteAction<Output, Error>;
  return {
    method: "GET",
    path: "/recipes/check",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadRecipesCheckInput(request.query),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });
      return createTransportResponse({ status: 200, body: result });
    },
  };
};

export const recipesCheckRoute = createRecipesCheckRoute();
