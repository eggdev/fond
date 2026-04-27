import { Cause, Chunk, Option } from "effect";

import type { StructuredLogger } from "@repo/observability/contracts/structured-log";
import type { ApplicationProblem } from "@repo/runtime/contracts/problem";
import { isProblemLike } from "@repo/runtime/contracts/problem";
import { ActionKernelError } from "@repo/runtime/errors/action-kernel-error";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import { isTransportInputError } from "@repo/transport/errors/transport-input-error";

import { isApiEffectFailure } from "@/errors/api-effect-failure";

export interface ApiProblemMapping {
  readonly actionName?: string;
  readonly causePretty?: string;
  readonly problem: ApplicationProblem;
  readonly status: number;
}

const runtimeProblem = (
  code: string,
  title: string,
  detail: string,
  metadata?: Readonly<Record<string, unknown>>,
): ApplicationProblem => ({
  category: "runtime",
  code,
  detail,
  metadata,
  retryable: false,
  severity: "error",
  title,
});

const internalProblem = (): ApplicationProblem => ({
  category: "runtime",
  code: "runtime.internal_error",
  detail: "An unexpected internal error occurred.",
  retryable: false,
  severity: "fatal",
  title: "Internal server error.",
});

const statusForProblem = (problem: ApplicationProblem): number => {
  if (problem.code === "transport.body.malformed_json") {
    return 400;
  }

  if (problem.code === "transport.body.unsupported_content_type") {
    return 415;
  }

  if (problem.code === "auth.unauthenticated") {
    return 401;
  }

  if (problem.category === "authorization") {
    return 403;
  }

  if (problem.category === "input") {
    return 422;
  }

  if (problem.code.endsWith(".not_found")) {
    return 404;
  }

  if (problem.code.endsWith(".conflict") || problem.code.includes("idempotency")) {
    return 409;
  }

  if (problem.category === "infrastructure" && problem.retryable) {
    return 503;
  }

  return 500;
};

const problemFromActionKernelError = (error: ActionKernelError): ApplicationProblem => {
  if (error.reason === "missing-idempotency-key") {
    return runtimeProblem(
      "runtime.missing_idempotency_key",
      "Missing idempotency key.",
      "Action invocation requires an idempotency key.",
      { actionName: error.actionName },
    );
  }

  if (error.reason === "idempotency-mismatch") {
    return runtimeProblem(
      "runtime.idempotency_mismatch",
      "Idempotency key mismatch.",
      error.details ?? "The action intent idempotency key does not match the execution context.",
      { actionName: error.actionName },
    );
  }

  return runtimeProblem(
    `runtime.${error.reason.replaceAll("-", "_")}`,
    "Action execution failed.",
    error.details ?? "The action could not be executed by the runtime kernel.",
    { actionName: error.actionName },
  );
};

const problemFromFailure = (failure: unknown): ApplicationProblem => {
  if (isTransportInputError(failure)) {
    return failure.problem;
  }

  if (isProblemLike(failure)) {
    return failure.problem;
  }

  if (failure instanceof ActionKernelError) {
    return problemFromActionKernelError(failure);
  }

  if (failure instanceof Error) {
    return createApplicationProblemError({
      category: "runtime",
      code: "runtime.unclassified_failure",
      title: "Action failed.",
      detail: failure.message,
    }).problem;
  }

  return internalProblem();
};

const mappingFromCause = (cause: Cause.Cause<unknown>, actionName?: string): ApiProblemMapping => {
  const failure = Option.getOrUndefined(Cause.failureOption(cause));

  if (failure !== undefined) {
    const problem = problemFromFailure(failure);

    return {
      actionName,
      causePretty: Cause.pretty(cause),
      problem,
      status: statusForProblem(problem),
    };
  }

  const defects = Chunk.toReadonlyArray(Cause.defects(cause));

  return {
    actionName,
    causePretty: Cause.pretty(cause),
    problem: {
      ...internalProblem(),
      metadata: {
        defectCount: defects.length,
      },
    },
    status: 500,
  };
};

export const mapErrorToApiProblem = (
  error: unknown,
  options: {
    readonly durationMs?: number;
    readonly logger: StructuredLogger;
    readonly request?: TransportRequest;
  },
): ApiProblemMapping => {
  const directProblem = problemFromFailure(error);
  const mapping = isApiEffectFailure(error)
    ? mappingFromCause(error.effectCause, error.actionName)
    : {
        problem: directProblem,
        status: statusForProblem(directProblem),
      };

  options.logger.error("api.request.failed", {
    actionName: mapping.actionName,
    cause: mapping.causePretty,
    code: mapping.problem.code,
    correlationId: options.request?.context.correlationId,
    durationMs: options.durationMs,
    path: options.request?.path,
    requestId: options.request?.context.requestId,
    status: mapping.status,
  });

  return mapping;
};
