import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { recipesCook } from "@repo/recipes/actions/recipes-cook";
import type { RecipesCookInput } from "@repo/recipes/contracts/recipes-cook-input";
import type { RecipesCookResult } from "@repo/recipes/contracts/recipes-cook-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type RecipesCookRouteAction<Output, Error> = ActionDefinition<
  "recipes.cook",
  RecipesCookInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateRecipesCookRouteOptions<Output = RecipesCookResult, Error = unknown> {
  readonly action?: RecipesCookRouteAction<Output, Error>;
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

const loadRecipesCookInput = (query: Record<string, TransportQueryValue>): RecipesCookInput => ({
  name: requiredSingleName(query.name),
});

export const createRecipesCookRoute = <Output = RecipesCookResult, Error = unknown>(
  options: CreateRecipesCookRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? recipesCook) as RecipesCookRouteAction<Output, Error>;
  return {
    method: "GET",
    path: "/recipes/cook",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadRecipesCookInput(request.query),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });
      return createTransportResponse({ status: 200, body: result });
    },
  };
};

export const recipesCookRoute = createRecipesCookRoute();
