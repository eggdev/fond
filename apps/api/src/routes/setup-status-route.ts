import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";

import { setupStatus } from "@repo/setup/actions/setup-status";
import type { SetupStatusResult } from "@repo/setup/contracts/setup-status-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type SetupStatusRouteAction<Output, Error> = ActionDefinition<
  "setup.status",
  Record<string, never>,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateSetupStatusRouteOptions<Output = SetupStatusResult, Error = unknown> {
  readonly action?: SetupStatusRouteAction<Output, Error>;
}

export const createSetupStatusRoute = <Output = SetupStatusResult, Error = unknown>(
  options: CreateSetupStatusRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? setupStatus) as SetupStatusRouteAction<Output, Error>;
  return {
    method: "GET",
    path: "/setup/status",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: {},
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });
      return createTransportResponse({ status: 200, body: result });
    },
  };
};

export const setupStatusRoute = createSetupStatusRoute();
