import type { IxWizardDirection } from '@repo/design-system/ui/ix-wizard-steps-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixWizardDirectionSchema = Schema.Literals([1, -1]);
export const ixWizardFocusIntentSchema = Schema.Literals(['list', 'panel']);

export const ixWizardStepsMessage = UiSchema.TaggedEnum({
  Went: { target: Schema.Number, intent: ixWizardFocusIntentSchema },
  PressedKey: { key: Schema.String },
  PressedNext: {},
});

export const ixWizardStepsEvents = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number, direction: ixWizardDirectionSchema },
  Completed: {},
});

export const ixWizardStepsSpec = {
  name: 'IxWizardSteps',
  props: Schema.Struct({
    steps: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.optional(Schema.Number),
    complete: Schema.Boolean,
  }),
  model: Schema.Struct({
    internal: Schema.Number,
    furthest: Schema.Number,
    focusSeq: Schema.Number,
    focusIntent: ixWizardFocusIntentSchema,
  }),
  message: ixWizardStepsMessage,
  events: ixWizardStepsEvents,
} as const;

export type IxWizardStepsProps = typeof ixWizardStepsSpec.props.Type;
export type IxWizardStepsModel = typeof ixWizardStepsSpec.model.Type;

export function clampIxWizardIndex(value: number, total: number): number {
  if (total < 1) {
    return 0;
  }
  return Math.max(0, Math.min(total - 1, Math.trunc(value)));
}

export function currentIxWizardIndex(props: IxWizardStepsProps, model: IxWizardStepsModel): number {
  return clampIxWizardIndex(props.index ?? model.internal, props.steps.length);
}

export function furthestIxWizardIndex(
  props: IxWizardStepsProps,
  model: IxWizardStepsModel,
): number {
  const total = props.steps.length;
  const current = currentIxWizardIndex(props, model);
  return Math.min(Math.max(model.furthest, current), Math.max(total - 1, 0));
}

export function nextIxWizardKeyTarget(
  props: IxWizardStepsProps,
  model: IxWizardStepsModel,
  key: string,
): number | undefined {
  const total = props.steps.length;
  if (total === 0) {
    return undefined;
  }
  const current = currentIxWizardIndex(props, model);
  const furthest = furthestIxWizardIndex(props, model);
  let target: number;
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    target = current + 1;
  } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
    target = current - 1;
  } else if (key === 'Home') {
    target = 0;
  } else if (key === 'End') {
    target = furthest;
  } else {
    return undefined;
  }
  return Math.min(clampIxWizardIndex(target, total), furthest);
}

export function stepIxWizardTransition(
  props: IxWizardStepsProps,
  model: IxWizardStepsModel,
  target: number,
):
  | {
      readonly next: number;
      readonly direction: IxWizardDirection;
      readonly nextFurthest: number;
    }
  | undefined {
  const total = props.steps.length;
  const current = currentIxWizardIndex(props, model);
  const next = clampIxWizardIndex(target, total);
  if (next === current) {
    return undefined;
  }
  const direction: IxWizardDirection = next > current ? 1 : -1;
  const nextFurthest = Math.max(model.furthest, current, next);
  return { next, direction, nextFurthest };
}
