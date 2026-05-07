import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { recipesCreate } from "@repo/recipes/actions/recipes-create";
import type { RecipesCreateInput } from "@repo/recipes/contracts/recipes-create-input";
import type { RecipesCreateResult } from "@repo/recipes/contracts/recipes-create-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type RecipesCreateRouteAction<Output, Error> = ActionDefinition<
  "recipes.create",
  RecipesCreateInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateRecipesCreateRouteOptions<Output = RecipesCreateResult, Error = unknown> {
  readonly action?: RecipesCreateRouteAction<Output, Error>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const loadInput = (request: TransportRequest): RecipesCreateInput => {
  if (!isRecord(request.body)) {
    throw createTransportInputError({
      code: "transport.input.expected_object",
      source: "body",
      title: "Invalid request input.",
      issues: [
        {
          code: "expected_object",
          expected: "object",
          message: "Expected object.",
          source: "body",
        },
      ],
    });
  }
  return {
    name: request.body.name as string,
    description: request.body.description as string | undefined,
    notes: request.body.notes as string | undefined,
    ingredients: request.body.ingredients as readonly string[] | undefined,
    steps: request.body.steps as readonly string[] | undefined,
  };
};

export const createRecipesCreateRoute = <Output = RecipesCreateResult, Error = unknown>(
  options: CreateRecipesCreateRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? recipesCreate) as RecipesCreateRouteAction<Output, Error>;
  return {
    method: "POST",
    path: "/recipes",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadInput(request),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });
      return createTransportResponse({ status: 201, body: result });
    },
  };
};

export const recipesCreateRoute = createRecipesCreateRoute();
