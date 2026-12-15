import type {
  IxTaskStep,
  IxTaskStepsOptions,
  IxTaskStepStatus,
} from '@repo/design-system/ui/ix-task-steps-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export type IxTaskStepRow = IxTaskStep & {
  readonly status: IxTaskStepStatus;
};

export type IxTaskStepsDerived = {
  readonly rows: ReadonlyArray<IxTaskStepRow>;
  readonly complete: boolean;
  readonly failed: boolean;
  readonly sentence: string;
  readonly terminalText: string;
};

export function deriveIxTaskSteps(input: {
  readonly steps: ReadonlyArray<IxTaskStep>;
  readonly current: number;
  readonly failed?: boolean | undefined;
}): IxTaskStepsDerived {
  const failed = input.failed ?? false;
  const complete = !failed && input.current >= input.steps.length;

  const rows: ReadonlyArray<IxTaskStepRow> = input.steps.map((step, index) => {
    let status: IxTaskStepStatus = 'pending';
    if (index < input.current) {
      status = 'done';
    } else if (index === input.current && failed) {
      status = 'error';
    } else if (index === input.current && !complete) {
      status = 'active';
    }
    return { ...step, status };
  });

  const active = rows.find((row) => row.status === 'active');
  const failedStep =
    input.steps[Math.min(Math.max(0, input.current), Math.max(0, input.steps.length - 1))];
  let sentence = '';
  if (failed) {
    sentence = `Failed at ${failedStep?.label ?? 'step'}`;
  } else if (complete) {
    sentence = `All ${input.steps.length} steps complete`;
  } else if (active) {
    sentence = `${active.label}, step ${input.current + 1} of ${input.steps.length}`;
  }

  let terminalText = '';
  if (complete) {
    terminalText = 'Run complete';
  } else if (failed) {
    terminalText = 'Run failed';
  }
  return { rows, complete, failed, sentence, terminalText };
}

export const ixTaskStepsMessage = UiSchema.TaggedEnum({
  Spoke: { sentence: Schema.String },
  Toggled: { id: Schema.String, index: Schema.Number },
});

export const ixTaskStepsEvents = UiSchema.TaggedEnum({
  StepToggled: { id: Schema.String, index: Schema.Number },
});

export const ixTaskStepsSpec = {
  name: 'IxTaskSteps',
  props: Schema.Struct({
    steps: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        meta: Schema.optional(Schema.String),
      }),
    ),
    current: Schema.Number,
    failed: Schema.Boolean,
    interactive: Schema.Boolean,
    label: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ spoken: Schema.String }),
  message: ixTaskStepsMessage,
  events: ixTaskStepsEvents,
} as const;

export function ixTaskStepsProps<M>(options: IxTaskStepsOptions<M>) {
  return {
    steps: options.steps.map((step) => ({
      id: step.id,
      label: step.label,
      ...(step.meta === undefined ? {} : { meta: step.meta }),
    })),
    current: options.current,
    failed: options.failed ?? false,
    interactive: options.onToggleStep !== undefined,
    label: options.label ?? 'Task progress',
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

export function ixTaskStepsSubscriptions(model: { readonly spoken: string }, sentence: string) {
  return [
    sentence !== '' &&
      model.spoken !== sentence &&
      Subscription.make('ix-task-steps-announce', [sentence], ([next]) =>
        Stream.fromEffect(Effect.sleep(500)).pipe(
          Stream.as(ixTaskStepsMessage.Spoke({ sentence: next })),
        ),
      ),
  ];
}
