import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';

export const ixLoadingButtonStatusSchema = Schema.Literals(['idle', 'loading', 'success', 'error']);

export const ixLoadingButtonMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Settled: { run: Schema.Number, ok: Schema.Boolean },
  ResetElapsed: { run: Schema.Number },
});

export const ixLoadingButtonEvents = UiSchema.TaggedEnum({
  Succeeded: {},
  Failed: {},
});

const actionRegistry = new Map<string, () => unknown>();

export function registerLoadingButtonAction(key: string, action: () => unknown) {
  actionRegistry.set(key, action);
}

export const runLoadingButtonAction = Command.make(
  'IxLoadingButtonRun',
  { args: { actionKey: Schema.String, run: Schema.Number } },
  ({ actionKey, run }) =>
    Effect.tryPromise({
      try: async () => {
        const action = actionRegistry.get(actionKey);
        return action ? await action() : undefined;
      },
      catch: (cause) => cause,
    }).pipe(
      Effect.match({
        onSuccess: () => ixLoadingButtonMessage.Settled({ run, ok: true }),
        onFailure: () => ixLoadingButtonMessage.Settled({ run, ok: false }),
      }),
    ),
);

export const resetLoadingButtonAfter = Command.make(
  'IxLoadingButtonResetAfter',
  { args: { ms: Schema.Number, run: Schema.Number } },
  ({ ms, run }) => Effect.sleep(ms).pipe(Effect.as(ixLoadingButtonMessage.ResetElapsed({ run }))),
);

export const ixLoadingButtonSpec = {
  name: 'IxLoadingButton',
  props: Schema.Struct({
    actionKey: Schema.String,
    label: Schema.String,
    loadingLabel: Schema.String,
    successLabel: Schema.String,
    errorLabel: Schema.String,
    resetAfter: Schema.Number,
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    status: ixLoadingButtonStatusSchema,
    run: Schema.Number,
  }),
  message: ixLoadingButtonMessage,
  events: ixLoadingButtonEvents,
} as const;

export type IxLoadingButtonProps = typeof ixLoadingButtonSpec.props.Type;
export type IxLoadingButtonModel = typeof ixLoadingButtonSpec.model.Type;

export function deriveIxLoadingButton(props: IxLoadingButtonProps, model: IxLoadingButtonModel) {
  const { status } = model;
  const loading = status === 'loading';
  const disabled = props.disabled || loading;
  let activeLabel = props.label;
  if (status === 'loading') {
    activeLabel = props.loadingLabel;
  } else if (status === 'success') {
    activeLabel = props.successLabel;
  } else if (status === 'error') {
    activeLabel = props.errorLabel;
  }
  let announcement = '';
  if (status === 'success') {
    announcement = props.successLabel;
  } else if (status === 'error') {
    announcement = props.errorLabel;
  }
  return {
    status,
    loading,
    disabled,
    activeLabel,
    announcement,
  };
}
