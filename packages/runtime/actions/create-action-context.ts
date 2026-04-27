import type { ActionIntent } from "@repo/action-intent/contracts/action-intent";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import type {
  ActionCapabilities,
  ActionClock,
  ActionContext,
  ActionEmit,
  ActionLogger,
  ActionRequestMetadata,
  ActionTracer,
} from "@repo/runtime/contracts/action-context";
import { createActionIdempotency } from "@repo/runtime/services/create-action-idempotency";

export interface CreateActionContextInput<
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
> {
  readonly actor: ActionContext<CapabilityNames, Transactional, Tx>["actor"];
  readonly auth: AuthContext;
  readonly capabilities?: ActionCapabilities<CapabilityNames>;
  readonly clock: ActionClock;
  readonly emit: ActionEmit;
  readonly intent: ActionIntent;
  readonly logger: ActionLogger;
  readonly request: ActionRequestMetadata;
  readonly tracer: ActionTracer;
  readonly tx?: Transactional extends true ? Tx : never;
}

export const createActionContext = <
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
>(
  input: CreateActionContextInput<CapabilityNames, Transactional, Tx>,
): ActionContext<CapabilityNames, Transactional, Tx> =>
  ({
    actor: input.actor,
    auth: input.auth,
    request: input.request,
    logger: input.logger,
    tracer: input.tracer,
    clock: input.clock,
    idempotency: createActionIdempotency({
      key: input.intent.idempotencyKey,
    }),
    emit: input.emit,
    capabilities: input.capabilities ?? {},
    ...(input.tx === undefined ? {} : { tx: input.tx }),
  }) as ActionContext<CapabilityNames, Transactional, Tx>;
