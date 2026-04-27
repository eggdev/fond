import { Data } from "effect";

import type { ApplicationProblem, ProblemIssue } from "@repo/runtime/contracts/problem";

export type TransportInputSource = "body" | "cookies" | "headers" | "path" | "query" | "request";

export class TransportInputError extends Data.TaggedError("TransportInputError")<{
  readonly cause?: unknown;
  readonly issues: readonly ProblemIssue[];
  readonly problem: ApplicationProblem;
  readonly source: TransportInputSource;
}> {}

export interface CreateTransportInputErrorInput {
  readonly code: string;
  readonly source: TransportInputSource;
  readonly cause?: unknown;
  readonly detail?: string;
  readonly issues?: readonly ProblemIssue[];
  readonly title?: string;
}

export const createTransportInputError = (
  input: CreateTransportInputErrorInput,
): TransportInputError => {
  const issues =
    input.issues?.map((issue) => ({
      ...issue,
      source: issue.source ?? input.source,
    })) ?? [];

  return new TransportInputError({
    cause: input.cause,
    issues,
    source: input.source,
    problem: {
      category: "input",
      code: input.code,
      detail: input.detail,
      issues,
      retryable: false,
      severity: "error",
      title: input.title ?? "Invalid request input.",
    },
  });
};

export const isTransportInputError = (input: unknown): input is TransportInputError =>
  input instanceof TransportInputError;

export const prependTransportInputErrorPath = (
  error: TransportInputError,
  pathPart: string,
  source: TransportInputSource,
): TransportInputError =>
  createTransportInputError({
    cause: error,
    code: error.problem.code,
    detail: error.problem.detail,
    source,
    title: error.problem.title,
    issues:
      error.issues.length === 0
        ? [
            {
              code: error.problem.code,
              message: error.problem.detail ?? error.problem.title,
              path: [pathPart],
              source,
            },
          ]
        : error.issues.map((issue) => ({
            ...issue,
            path: [pathPart, ...(issue.path ?? [])],
            source,
          })),
  });
