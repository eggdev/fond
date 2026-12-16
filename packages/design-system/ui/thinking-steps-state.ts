import type { StepStatus } from '@repo/design-system/ui/thinking-steps-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The status of the step at `index` while the run is at step `current`. */
export function stepStatus(index: number, current: number): StepStatus {
  if (index < current) {
    return 'complete';
  }
  return index === current ? 'active' : 'pending';
}

const labels: globalThis.Record<StepStatus, string> = {
  complete: 'complete',
  active: 'in progress',
  pending: 'pending',
};

/** The spoken status of a step, for a screen reader. */
export function statusLabel(status: StepStatus) {
  return labels[status];
}

/** A description shows once the step has started and the caller gave one. */
export function showsDescription(status: StepStatus, description: unknown) {
  if (status === 'pending') {
    return false;
  }
  return (
    description !== undefined && description !== null && description !== '' && description !== false
  );
}

/** The gallery's walk through three steps: Advance moves the active step, Reset starts over. */
export const ThinkingStepsDemoMessage = UiSchema.TaggedEnum({ Advanced: {}, Reset: {} });
export const thinkingStepsDemoSpec = {
  name: 'ThinkingStepsDemo',
  model: Schema.Struct({ current: Schema.Number }),
  message: ThinkingStepsDemoMessage,
} as const;

const definition = Component.define(thinkingStepsDemoSpec);
const demo = {
  init: definition.init(() => ({ current: 1 })),
  update: definition.update({
    Advanced: ($) => $.evolve({ current: Math.min(3, $.model.current + 1) }),
    Reset: ($) => $.evolve({ current: 0 }),
  }),
};
type DemoUpdate = Component.Update<
  typeof thinkingStepsDemoSpec.model.Type,
  typeof ThinkingStepsDemoMessage.Type,
  never,
  globalThis.Record<never, never>
>;
export const thinkingStepsDemoState = {
  init: demo.init,
  update: ($: DemoUpdate, message: typeof ThinkingStepsDemoMessage.Type) => demo.update($, message),
};
