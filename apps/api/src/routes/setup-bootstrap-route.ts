import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { setupBootstrap } from "@repo/setup/actions/setup-bootstrap";
import type { SetupBootstrapInput } from "@repo/setup/contracts/setup-bootstrap-input";
import type { SetupBootstrapResult } from "@repo/setup/contracts/setup-bootstrap-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type SetupBootstrapRouteAction<Output, Error> = ActionDefinition<
  "setup.bootstrap",
  SetupBootstrapInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreateSetupBootstrapRouteOptions<Output = SetupBootstrapResult, Error = unknown> {
  readonly action?: SetupBootstrapRouteAction<Output, Error>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const loadInput = (request: TransportRequest): SetupBootstrapInput => {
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
    userEmail: request.body.userEmail as string,
    userName: request.body.userName as string,
    householdName: request.body.householdName as string,
    pantryName: request.body.pantryName as string,
  };
};

export const createSetupBootstrapRoute = <Output = SetupBootstrapResult, Error = unknown>(
  options: CreateSetupBootstrapRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? setupBootstrap) as SetupBootstrapRouteAction<Output, Error>;
  return {
    method: "POST",
    path: "/setup/bootstrap",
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

export const setupBootstrapRoute = createSetupBootstrapRoute();
