import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { ResolveAuth } from "@repo/auth/services/resolve-auth";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import type { ActionLogger, ActionTracer } from "@repo/runtime/contracts/action-context";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";

import { ApiEffectFailure } from "@/errors/api-effect-failure";

export interface ExecuteApiActionInput<
  Name extends string,
  Input,
  Output,
  Error,
  CapabilityNames extends string,
  Transactional extends boolean,
  Tx,
> {
  readonly definition: ActionDefinition<
    Name,
    Input,
    Output,
    Error,
    CapabilityNames,
    Transactional,
    Tx
  >;
  readonly input: Input;
  readonly logger?: ActionLogger;
  readonly request: TransportRequest;
  readonly resolveAuth: ResolveAuth;
  readonly tracer?: ActionTracer;
}

export const executeApiAction = async <
  Name extends string,
  Input,
  Output,
  Error,
  CapabilityNames extends string,
  Transactional extends boolean,
  Tx,
>({
  definition,
  input,
  logger: providedLogger,
  request,
  resolveAuth,
  tracer: providedTracer,
}: ExecuteApiActionInput<
  Name,
  Input,
  Output,
  Error,
  CapabilityNames,
  Transactional,
  Tx
>): Promise<Output> => {
  const resolvedAuthExit = await Effect.runPromiseExit(
    resolveAuth.resolve({
      request,
    }),
  );

  if (resolvedAuthExit._tag === "Failure") {
    throw new ApiEffectFailure({
      effectCause: resolvedAuthExit.cause,
      phase: "auth",
    });
  }

  const resolvedAuth = resolvedAuthExit.value;

  const intent = createActionIntent({
    name: definition.name,
    input,
    mode: "invoke",
    surface: request.context.surface,
    source: request.context.source,
    idempotencyKey:
      request.headers["x-idempotency-key"] ?? request.context.requestId ?? crypto.randomUUID(),
    correlationId: request.context.correlationId,
    causationId: request.context.causationId,
    requestedAt: request.context.receivedAt,
  });

  const { emit } = createActionEmitter();
  const logger = providedLogger ?? createActionLogger().logger;
  const tracer = providedTracer ?? createActionTracer().tracer;

  const context = createActionContext({
    actor: resolvedAuth.actor,
    auth: resolvedAuth.auth,
    clock: {
      now: () => new Date(),
    },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, {
      correlationId: request.context.correlationId,
      generatedRequestId: request.context.requestId,
      receivedAt: request.context.receivedAt,
    }),
    tracer,
  });

  // The helper provides the only required environment for adapter-executed actions.
  const actionExit = await Effect.runPromiseExit(
    provideActionContext(invokeAction(definition, intent), context) as Effect.Effect<
      Output,
      Error,
      never
    >,
  );

  if (actionExit._tag === "Failure") {
    throw new ApiEffectFailure({
      actionName: definition.name,
      effectCause: actionExit.cause,
      phase: "action",
    });
  }

  return actionExit.value;
};
