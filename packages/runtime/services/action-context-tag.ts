import { Context } from "effect";

import type { ActionContext, AnyActionContext } from "@repo/runtime/contracts/action-context";

const ActionContextTag = Context.GenericTag<AnyActionContext, AnyActionContext>(
  "@repo/runtime/ActionContext",
);

export const actionContextTag = ActionContextTag;

export const narrowActionContextTag = <
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
>() =>
  ActionContextTag as Context.Tag<
    AnyActionContext,
    ActionContext<CapabilityNames, Transactional, Tx>
  >;
