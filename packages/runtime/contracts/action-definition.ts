import type { Effect } from "effect";

import type { ActionIntent } from "@repo/action-intent/contracts/action-intent";
import type { ActionCapabilityName, ActionContext } from "@repo/runtime/contracts/action-context";

export type ActionKind = "atomic" | "orchestrator" | "reactive";

export type ActionVisibility = "internal" | "public";

export type ActionError = unknown;

export interface ActionDefinitionShape<
  Name extends string,
  Input,
  Output,
  Error,
  CapabilityNames extends ActionCapabilityName,
  Transactional extends boolean,
  Tx,
> {
  readonly name: Name;
  readonly kind: ActionKind;
  readonly visibility: ActionVisibility;
  readonly transactional: Transactional;
  readonly capabilities: readonly CapabilityNames[];
  readonly input: Input;
  readonly output: Output;
  readonly handler: (
    input: Input,
  ) => Effect.Effect<Output, Error, ActionContext<CapabilityNames, Transactional, Tx>>;
}

export interface ActionDefinition<
  Name extends string = string,
  Input = unknown,
  Output = unknown,
  Error = ActionError,
  CapabilityNames extends ActionCapabilityName = never,
  Transactional extends boolean = false,
  Tx = never,
> extends ActionDefinitionShape<Name, Input, Output, Error, CapabilityNames, Transactional, Tx> {}

export type ActionIntentForDefinition<Definition extends ActionDefinition> = ActionIntent<
  Definition["name"],
  Definition["input"]
>;
