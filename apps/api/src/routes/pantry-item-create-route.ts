import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

import { pantryItemCreate } from "@repo/pantry/actions/pantry-item-create";
import type { PantryItemCreateInput } from "@repo/pantry/contracts/pantry-item-create-input";
import type { PantryItemCreateResult } from "@repo/pantry/contracts/pantry-item-create-result";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

import type { ApiRoute } from "@/contracts/api-route";
import { executeApiAction } from "@/runtime/execute-api-action";

type PantryItemCreateRouteAction<Output, Error> = ActionDefinition<
  "pantry.item.create",
  PantryItemCreateInput,
  Output,
  Error,
  never,
  false,
  never
>;

export interface CreatePantryItemCreateRouteOptions<
  Output = PantryItemCreateResult,
  Error = unknown,
> {
  readonly action?: PantryItemCreateRouteAction<Output, Error>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const loadPantryItemCreateInput = (request: TransportRequest): PantryItemCreateInput => {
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
    name: request.body.name as PantryItemCreateInput["name"],
    category: request.body.category as PantryItemCreateInput["category"],
    quantityEstimate: request.body.quantityEstimate as PantryItemCreateInput["quantityEstimate"],
    confidence: request.body.confidence as PantryItemCreateInput["confidence"],
    source: request.body.source as PantryItemCreateInput["source"],
    eventTime: request.body.eventTime as PantryItemCreateInput["eventTime"],
    interactionId: request.body.interactionId as PantryItemCreateInput["interactionId"],
  };
};

export const createPantryItemCreateRoute = <Output = PantryItemCreateResult, Error = unknown>(
  options: CreatePantryItemCreateRouteOptions<Output, Error> = {},
): ApiRoute => {
  const action = (options.action ?? pantryItemCreate) as PantryItemCreateRouteAction<Output, Error>;

  return {
    method: "POST",
    path: "/pantry/items",
    handle: async (request, routeOptions) => {
      const result = await executeApiAction({
        definition: action,
        input: loadPantryItemCreateInput(request),
        logger: routeOptions.logger,
        request,
        resolveAuth: routeOptions.resolveAuth,
        tracer: routeOptions.tracer,
      });

      return createTransportResponse({
        status: 201,
        body: result,
      });
    },
  };
};

export const pantryItemCreateRoute = createPantryItemCreateRoute();
