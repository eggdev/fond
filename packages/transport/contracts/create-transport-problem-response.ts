import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import type {
  CreateTransportProblemInput,
  TransportProblem,
} from "@repo/transport/contracts/transport-problem";
import type { TransportResponse } from "@repo/transport/contracts/transport-response";

const defaultTypeBaseUrl = "urn:harness:problem:";

export const createTransportProblem = (input: CreateTransportProblemInput): TransportProblem => ({
  type: `${input.typeBaseUrl ?? defaultTypeBaseUrl}${input.problem.code}`,
  title: input.problem.title,
  status: input.status,
  action: input.action,
  category: input.problem.category,
  code: input.problem.code,
  correlationId: input.correlationId,
  detail: input.problem.detail,
  instance: input.instance,
  issues: input.problem.issues,
  requestId: input.requestId,
  retryable: input.problem.retryable,
});

export const createTransportProblemResponse = (
  input: CreateTransportProblemInput,
): TransportResponse<TransportProblem> =>
  createTransportResponse({
    status: input.status,
    headers: {
      "content-type": "application/problem+json",
    },
    body: createTransportProblem(input),
  });
