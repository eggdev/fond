import type {
  ApplicationProblem,
  ProblemCategory,
  ProblemIssue,
} from "@repo/runtime/contracts/problem";

export interface TransportProblem {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly action?: string;
  readonly category: ProblemCategory;
  readonly code: string;
  readonly correlationId?: string;
  readonly detail?: string;
  readonly instance?: string;
  readonly issues?: readonly ProblemIssue[];
  readonly requestId?: string;
  readonly retryable: boolean;
}

export interface CreateTransportProblemInput {
  readonly problem: ApplicationProblem;
  readonly status: number;
  readonly action?: string;
  readonly correlationId?: string;
  readonly instance?: string;
  readonly requestId?: string;
  readonly typeBaseUrl?: string;
}
