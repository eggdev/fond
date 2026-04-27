import type { ActionIntent } from "@repo/action-intent/contracts/action-intent";
import type { ActionRequestMetadata } from "@repo/runtime/contracts/action-context";

export interface CreateActionRequestOptions {
  readonly correlationId?: string;
  readonly generatedRequestId?: string;
  readonly receivedAt?: string;
}

export const createActionRequest = (
  intent: ActionIntent,
  options: CreateActionRequestOptions = {},
): ActionRequestMetadata => ({
  id: options.generatedRequestId ?? `${intent.name}:${intent.idempotencyKey}`,
  correlationId: intent.correlationId ?? options.correlationId ?? intent.idempotencyKey,
  causationId: intent.causationId,
  surface: intent.surface,
  source: intent.source,
  receivedAt: options.receivedAt ?? intent.requestedAt,
});
