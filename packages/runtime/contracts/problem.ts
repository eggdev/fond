export type ProblemCategory =
  | "auth"
  | "authorization"
  | "domain"
  | "input"
  | "infrastructure"
  | "runtime";

export type ProblemSeverity = "error" | "fatal" | "warning";

export interface ProblemIssue {
  readonly code: string;
  readonly message: string;
  readonly expected?: string;
  readonly path?: readonly string[];
  readonly pointer?: string;
  readonly received?: string;
  readonly source?: string;
}

export interface ApplicationProblem {
  readonly category: ProblemCategory;
  readonly code: string;
  readonly title: string;
  readonly detail?: string;
  readonly issues?: readonly ProblemIssue[];
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly retryable: boolean;
  readonly severity: ProblemSeverity;
}

export interface ProblemLike {
  readonly problem: ApplicationProblem;
}

export const isProblemLike = (input: unknown): input is ProblemLike =>
  typeof input === "object" &&
  input !== null &&
  "problem" in input &&
  typeof (input as { readonly problem?: unknown }).problem === "object" &&
  (input as { readonly problem?: unknown }).problem !== null;
