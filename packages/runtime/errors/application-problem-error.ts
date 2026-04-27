import { Data } from "effect";

import type { ApplicationProblem } from "@repo/runtime/contracts/problem";

export class ApplicationProblemError extends Data.TaggedError("ApplicationProblemError")<{
  readonly cause?: unknown;
  readonly problem: ApplicationProblem;
}> {}

export interface CreateApplicationProblemErrorInput {
  readonly category: ApplicationProblem["category"];
  readonly code: string;
  readonly title: string;
  readonly cause?: unknown;
  readonly detail?: string;
  readonly issues?: ApplicationProblem["issues"];
  readonly metadata?: ApplicationProblem["metadata"];
  readonly retryable?: boolean;
  readonly severity?: ApplicationProblem["severity"];
}

export const createApplicationProblemError = (
  input: CreateApplicationProblemErrorInput,
): ApplicationProblemError =>
  new ApplicationProblemError({
    cause: input.cause,
    problem: {
      category: input.category,
      code: input.code,
      title: input.title,
      detail: input.detail,
      issues: input.issues,
      metadata: input.metadata,
      retryable: input.retryable ?? false,
      severity: input.severity ?? "error",
    },
  });
