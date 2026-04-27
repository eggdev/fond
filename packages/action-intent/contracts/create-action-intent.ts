import type {
  ActionIntent,
  ActionIntentMode,
  ActionSurface,
} from "@repo/action-intent/contracts/action-intent";

export interface CreateActionIntentInput<Name extends string, Input> {
  readonly name: Name;
  readonly input: Input;
  readonly mode: ActionIntentMode;
  readonly surface: ActionSurface;
  readonly source: string;
  readonly idempotencyKey: string;
  readonly correlationId?: string;
  readonly causationId?: string;
  readonly requestedAt?: string;
}

export const createActionIntent = <Name extends string, Input>(
  input: CreateActionIntentInput<Name, Input>,
): ActionIntent<Name, Input> => ({
  ...input,
  requestedAt: input.requestedAt ?? new Date().toISOString(),
});
