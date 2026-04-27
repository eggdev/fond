import type { ActionIdempotency } from "@repo/runtime/contracts/action-context";

export interface CreateActionIdempotencyOptions {
  readonly key: string;
  readonly replayed?: boolean;
}

export const createActionIdempotency = (
  options: CreateActionIdempotencyOptions,
): ActionIdempotency => ({
  key: options.key,
  replayed: options.replayed ?? false,
});
