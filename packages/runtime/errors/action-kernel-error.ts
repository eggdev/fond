import { Data } from "effect";

export class ActionKernelError extends Data.TaggedError("ActionKernelError")<{
  readonly actionName: string;
  readonly details?: string;
  readonly reason:
    | "idempotency-mismatch"
    | "intent-name-mismatch"
    | "missing-capability"
    | "missing-idempotency-key"
    | "missing-transaction";
}> {}
