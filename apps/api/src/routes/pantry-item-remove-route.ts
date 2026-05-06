import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { pantryItemRemove } from "@repo/pantry/actions/pantry-item-remove";
import type { PantryItemRemoveInput } from "@repo/pantry/contracts/pantry-item-remove-input";
import type { PantryItemRemoveResult } from "@repo/pantry/contracts/pantry-item-remove-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type PantryItemRemoveRouteAction<Output, Error> = ActionDefinition<
  "pantry.item.remove",
  PantryItemRemoveInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreatePantryItemRemoveRouteOptions<
  Output = PantryItemRemoveResult,
  Error = unknown,
> {
  readonly action?: PantryItemRemoveRouteAction<Output, Error>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const loadPantryItemRemoveInput = (request: TransportRequest): PantryItemRemoveInput => {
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
    name: request.body.name as PantryItemRemoveInput["name"],
    source: request.body.source as PantryItemRemoveInput["source"],
    eventTime: request.body.eventTime as PantryItemRemoveInput["eventTime"],
    interactionId: request.body.interactionId as PantryItemRemoveInput["interactionId"],
  };
};

export const createPantryItemRemoveRoute = <Output = PantryItemRemoveResult, Error = unknown>(
  options: CreatePantryItemRemoveRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? pantryItemRemove) as PantryItemRemoveRouteAction<Output, Error>;

  return {
    method: "POST",
    path: "/pantry/items/remove",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadPantryItemRemoveInput(request),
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

export const pantryItemRemoveRoute = createPantryItemRemoveRoute();
