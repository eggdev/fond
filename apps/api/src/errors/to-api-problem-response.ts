import { createTransportProblemResponse } from "@repo/transport/contracts/create-transport-problem-response";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import type { TransportResponse } from "@repo/transport/contracts/transport-response";
import type { TransportProblem } from "@repo/transport/contracts/transport-problem";

import type { ApiProblemMapping } from "@/errors/map-error-to-api-problem";

export const toApiProblemResponse = (
  mapping: ApiProblemMapping,
  request?: TransportRequest,
): TransportResponse<TransportProblem> =>
  createTransportProblemResponse({
    action: mapping.actionName,
    correlationId: request?.context.correlationId,
    instance: request?.context.requestId,
    problem: mapping.problem,
    requestId: request?.context.requestId,
    status: mapping.status,
  });
