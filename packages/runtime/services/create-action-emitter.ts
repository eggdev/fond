import { Effect } from "effect";

import type { ActionEmit, ActionEvent } from "@repo/runtime/contracts/action-context";

export const createActionEmitter = (): {
  readonly emit: ActionEmit;
  readonly events: ActionEvent[];
} => {
  const events: ActionEvent[] = [];

  return {
    events,
    emit: (event) =>
      Effect.sync(() => {
        events.push(event);
      }),
  };
};
