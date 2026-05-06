import { Effect } from "effect";

import type { ActionIntent } from "@repo/action-intent/contracts/action-intent";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";
import { ActionKernelError } from "@repo/runtime/errors/action-kernel-error";
import { narrowActionContextTag } from "@repo/runtime/services/action-context-tag";

export const invokeAction = <
  Name extends string,
  Input,
  Output,
  Error,
  CapabilityNames extends string,
  Transactional extends boolean,
  Tx,
>(
  definition: ActionDefinition<Name, Input, Output, Error, CapabilityNames, Transactional, Tx>,
  intent: ActionIntent<Name, Input>,
) =>
  Effect.gen(function* () {
    if (intent.name !== definition.name) {
      return yield* Effect.fail(
        new ActionKernelError({
          actionName: definition.name,
          details: `Received intent for ${intent.name}.`,
          reason: "intent-name-mismatch",
        }),
      );
    }

    if (intent.idempotencyKey.length === 0) {
      return yield* Effect.fail(
        new ActionKernelError({
          actionName: definition.name,
          reason: "missing-idempotency-key",
        }),
      );
    }

    const context =
      yield* Effect.serviceOptional(narrowActionContextTag<CapabilityNames, Transactional, Tx>());

    if (context.idempotency.key !== intent.idempotencyKey) {
      return yield* Effect.fail(
        new ActionKernelError({
          actionName: definition.name,
          details: `Context key ${context.idempotency.key} does not match intent key ${intent.idempotencyKey}.`,
          reason: "idempotency-mismatch",
        }),
      );
    }

    if (definition.transactional && !("tx" in context)) {
      return yield* Effect.fail(
        new ActionKernelError({
          actionName: definition.name,
          reason: "missing-transaction",
        }),
      );
    }

    for (const capability of definition.capabilities) {
      if (!(capability in context.capabilities)) {
        return yield* Effect.fail(
          new ActionKernelError({
            actionName: definition.name,
            details: `Missing capability: ${capability}.`,
            reason: "missing-capability",
          }),
        );
      }
    }

    context.logger.info("action.invoke.started", {
      actionName: definition.name,
      actionKind: definition.kind,
      correlationId: context.request.correlationId,
      idempotencyKeyLength: context.idempotency.key.length,
      surface: context.request.surface,
      visibility: definition.visibility,
    });

    const actionEffect = definition.handler(intent.input).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          context.logger.info("action.invoke.succeeded", {
            actionName: definition.name,
            correlationId: context.request.correlationId,
            replayed: context.idempotency.replayed,
          });
        }),
      ),
      Effect.tapError((error) =>
        Effect.sync(() => {
          context.logger.error("action.invoke.failed", {
            actionName: definition.name,
            correlationId: context.request.correlationId,
            error,
          });
        }),
      ),
    );

    return yield* context.tracer.span(definition.name, actionEffect, {
      "action.kind": definition.kind,
      "action.visibility": definition.visibility,
      "request.correlation_id": context.request.correlationId,
      "request.id": context.request.id,
      "request.surface": context.request.surface,
    });
  });
