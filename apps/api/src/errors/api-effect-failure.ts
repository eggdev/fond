import type { Cause } from "effect";

export type ApiEffectFailurePhase = "action" | "auth";

export class ApiEffectFailure<Error> extends Error {
  readonly actionName?: string;
  readonly effectCause: Cause.Cause<Error>;
  readonly phase: ApiEffectFailurePhase;

  constructor(input: {
    readonly effectCause: Cause.Cause<Error>;
    readonly phase: ApiEffectFailurePhase;
    readonly actionName?: string;
  }) {
    super(`API ${input.phase} effect failed.`);
    this.name = "ApiEffectFailure";
    this.actionName = input.actionName;
    this.effectCause = input.effectCause;
    this.phase = input.phase;
  }
}

export const isApiEffectFailure = (input: unknown): input is ApiEffectFailure<unknown> =>
  input instanceof ApiEffectFailure;
