import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { pantryItemConsume } from "@repo/pantry/actions/pantry-item-consume";
import type { PantryItemConsumeInput } from "@repo/pantry/contracts/pantry-item-consume-input";
import type { PantryItemConsumeResult } from "@repo/pantry/contracts/pantry-item-consume-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type PantryItemConsumeRouteAction<Output, Error> = ActionDefinition<
  "pantry.item.consume",
  PantryItemConsumeInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreatePantryItemConsumeRouteOptions<
  Output = PantryItemConsumeResult,
  Error = unknown,
> {
  readonly action?: PantryItemConsumeRouteAction<Output, Error>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const loadPantryItemConsumeInput = (request: TransportRequest): PantryItemConsumeInput => {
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
    name: request.body.name as PantryItemConsumeInput["name"],
    reason: request.body.reason as PantryItemConsumeInput["reason"],
    source: request.body.source as PantryItemConsumeInput["source"],
    eventTime: request.body.eventTime as PantryItemConsumeInput["eventTime"],
    interactionId: request.body.interactionId as PantryItemConsumeInput["interactionId"],
  };
};

export const createPantryItemConsumeRoute = <Output = PantryItemConsumeResult, Error = unknown>(
  options: CreatePantryItemConsumeRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? pantryItemConsume) as PantryItemConsumeRouteAction<
    Output,
    Error
  >;

  return {
    method: "POST",
    path: "/pantry/items/consume",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadPantryItemConsumeInput(request),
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

export const pantryItemConsumeRoute = createPantryItemConsumeRoute();
