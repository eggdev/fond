import { Effect } from "effect";

import type { ActionContext, AnyActionContext } from "@repo/runtime/contracts/action-context";
import { narrowActionContextTag } from "@repo/runtime/services/action-context-tag";

export const getActionContext = <
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
>() => Effect.serviceOptional(narrowActionContextTag<CapabilityNames, Transactional, Tx>());

export const provideActionContext = <
  A,
  E,
  R,
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
>(
  effect: Effect.Effect<A, E, R>,
  context: ActionContext<CapabilityNames, Transactional, Tx>,
): Effect.Effect<A, E, Exclude<R, AnyActionContext>> =>
  Effect.provideService(
    effect,
    narrowActionContextTag<CapabilityNames, Transactional, Tx>(),
    context,
  );
