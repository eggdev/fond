import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

export const defineAction = <
  Name extends string,
  Input,
  Output,
  Error,
  CapabilityNames extends string,
  Transactional extends boolean,
  Tx,
>(
  definition: ActionDefinition<Name, Input, Output, Error, CapabilityNames, Transactional, Tx>,
): ActionDefinition<Name, Input, Output, Error, CapabilityNames, Transactional, Tx> => definition;
