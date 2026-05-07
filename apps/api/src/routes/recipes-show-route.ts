import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportQueryValue } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { recipesShow } from "@repo/recipes/actions/recipes-show";
import type { RecipesShowInput } from "@repo/recipes/contracts/recipes-show-input";
import type { RecipesShowResult } from "@repo/recipes/contracts/recipes-show-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type RecipesShowRouteAction<Output, Error> = ActionDefinition<
  "recipes.show",
  RecipesShowInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateRecipesShowRouteOptions<Output = RecipesShowResult, Error = unknown> {
  readonly action?: RecipesShowRouteAction<Output, Error>;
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

const loadRecipesShowInput = (query: Record<string, TransportQueryValue>): RecipesShowInput => ({
  name: requiredSingleName(query.name),
});

export const createRecipesShowRoute = <Output = RecipesShowResult, Error = unknown>(
  options: CreateRecipesShowRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? recipesShow) as RecipesShowRouteAction<Output, Error>;
  return {
    method: "GET",
    path: "/recipes/show",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadRecipesShowInput(request.query),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });
      return createTransportResponse({ status: 200, body: result });
    },
  };
};

export const recipesShowRoute = createRecipesShowRoute();
