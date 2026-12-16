import type { IxValidationStatus } from '@repo/design-system/ui/ix-inline-validation-options';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount, UiSchema } from 'effect/ui';

export const ixValidationStatusSchema = Schema.Literals(['idle', 'pending', 'valid', 'invalid']);

export const ixInlineValidationMessage = UiSchema.TaggedEnum({
  ChangedInput: { value: Schema.String },
  FocusedInput: {},
  BlurredInput: {},
  CheckedValue: { error: Schema.NullOr(Schema.String), filled: Schema.Boolean },
  WaitedOutDebounce: { error: Schema.String },
});

export const ixInlineValidationEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
});

export const ixInlineValidationSpec = {
  name: 'IxInlineValidation',
  props: Schema.Struct({
    value: Schema.String,
    check: Schema.NullOr(Schema.String),
    debounce: Schema.Number,
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    touched: Schema.Boolean,
    focused: Schema.Boolean,
    status: ixValidationStatusSchema,
    error: Schema.NullOr(Schema.String),
    message: Schema.String,
  }),
  message: ixInlineValidationMessage,
  events: ixInlineValidationEvents,
} as const;

export type IxInlineValidationModel = typeof ixInlineValidationSpec.model.Type;

export const ixInlineValidationLineHeight = 16;

export function blurIxValidationModel(
  value: string,
  check: string | null,
): Partial<IxInlineValidationModel> {
  if (check === null) {
    const status: IxValidationStatus = value.length > 0 ? 'valid' : 'idle';
    return {
      touched: true,
      focused: false,
      status,
      error: null,
    };
  }
  return {
    touched: true,
    focused: false,
    status: 'invalid',
    error: check,
    message: check,
  };
}

export function checkedIxValidationPatch(
  model: IxInlineValidationModel,
  error: string | null,
  filled: boolean,
): Partial<IxInlineValidationModel> | null {
  const resolved: IxValidationStatus = filled ? 'valid' : 'idle';
  if (error === null) {
    if (model.status === resolved && model.error === null) {
      return null;
    }
    return { status: resolved, error: null };
  }
  if (model.status === 'invalid') {
    return null;
  }
  return { status: 'pending', error: null };
}

export function deriveIxValidationDisplay(
  value: string,
  check: string | null,
  model: IxInlineValidationModel,
): { readonly status: IxValidationStatus; readonly error: string | null } {
  if (model.touched && check === null) {
    return {
      status: value.length > 0 ? 'valid' : 'idle',
      error: null,
    };
  }
  return {
    status: model.status,
    error: model.error,
  };
}

export const ixInlineValidationEffect = Mount.makeStream(
  'IxInlineValidationEffect',
  {
    args: {
      touched: Schema.Boolean,
      filled: Schema.Boolean,
      error: Schema.NullOr(Schema.String),
      debounce: Schema.Number,
      value: Schema.String,
    },
  },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof ixInlineValidationMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          let handle: ReturnType<typeof setTimeout> | undefined;
          const run = (next: typeof args) => {
            if (handle !== undefined) {
              clearTimeout(handle);
              handle = undefined;
            }
            if (!next.touched) {
              return;
            }
            Queue.offerUnsafe(
              queue,
              ixInlineValidationMessage.CheckedValue({ error: next.error, filled: next.filled }),
            );
            if (next.error !== null) {
              const errorText = next.error;
              handle = setTimeout(() => {
                handle = undefined;
                Queue.offerUnsafe(
                  queue,
                  ixInlineValidationMessage.WaitedOutDebounce({ error: errorText }),
                );
              }, next.debounce);
            }
          };
          let last = args;
          run(last);
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                if (
                  next.touched === last.touched &&
                  next.filled === last.filled &&
                  next.error === last.error &&
                  next.debounce === last.debounce &&
                  next.value === last.value
                ) {
                  return;
                }
                last = next;
                run(next);
              }),
            ),
          );
          return () => {
            if (handle !== undefined) {
              clearTimeout(handle);
            }
          };
        }),
        (cleanup) => Effect.sync(() => cleanup()),
      ),
    ),
);

export const ixValidationCheckIcon = [['path', { d: 'M20 6 9 17l-5-5' }]] as const;

export const ixValidationAlertIcon = [
  ['path', { d: 'M12 6v7' }],
  ['path', { d: 'M12 17.5h.01' }],
] as const;
