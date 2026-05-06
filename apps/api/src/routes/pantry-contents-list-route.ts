import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";

import { pantryContentsList } from "@repo/pantry/actions/pantry-contents-list";
import type { PantryContentsListInput } from "@repo/pantry/contracts/pantry-contents-list-input";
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
        input: {},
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
