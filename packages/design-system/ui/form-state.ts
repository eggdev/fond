import type { FormErrors, FormOptions, FormValues } from '@repo/design-system/ui/field-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const Values = Schema.Record(Schema.String, Schema.Unknown);
const Errors = Schema.Record(Schema.String, Schema.String);
type Resolver = (values: FormValues) => FormErrors;
const resolver = Schema.declare<Resolver>(
  (input): input is Resolver => typeof input === 'function',
);
export const formMessage = UiSchema.TaggedEnum({
  Changed: { name: Schema.String, value: Schema.String },
  Submitted: {},
  Reset: {},
});
const events = UiSchema.TaggedEnum({ Submitted: { values: Values }, Invalid: { errors: Errors } });
export const formSpec = {
  name: 'DesignSystemForm',
  props: Schema.Struct({
    defaultValues: Values,
    resolver: Schema.optional(resolver),
    submitting: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    values: Values,
    errors: Errors,
    isSubmitted: Schema.Boolean,
    isSubmitSuccessful: Schema.Boolean,
    focusTick: Schema.Int,
    focusName: Schema.String,
  }),
  message: formMessage,
  events,
} as const;

const definition = Component.define(formSpec);
const initial = (values: FormValues) => ({
  values,
  errors: {},
  isSubmitted: false,
  isSubmitSuccessful: false,
  focusTick: 0,
  focusName: '',
});
function validation(check: typeof resolver.Type | undefined, values: FormValues) {
  const result: globalThis.Record<string, string> = {};
  for (const [name, message] of Object.entries(check?.(values) ?? {})) {
    if (message) {
      result[name] = message;
    }
  }
  return result;
}
const reducer = definition.update({
  Changed: ($, { name, value }) => {
    const values = { ...$.model.values, [name]: value };
    if (!$.model.isSubmitted) {
      return $.evolve({ values });
    }
    const errors = { ...$.model.errors };
    const message = validation($.props.resolver, values)[name];
    if (message) {
      errors[name] = message;
    } else {
      const { [name]: _old, ...remaining } = errors;
      return $.evolve({ values, errors: remaining });
    }
    return $.evolve({ values, errors });
  },
  Submitted: ($) => {
    if ($.props.submitting === true) {
      return $.evolve({});
    }
    const errors = validation($.props.resolver, $.model.values);
    return Object.keys(errors).length
      ? $.evolve({
          errors,
          isSubmitted: true,
          isSubmitSuccessful: false,
          focusTick: $.model.focusTick + 1,
          focusName:
            Object.keys($.model.values).find((name) => errors[name]) ??
            Object.keys(errors)[0] ??
            '',
        }).emit(events.Invalid({ errors }))
      : $.evolve({ errors, isSubmitted: true, isSubmitSuccessful: true }).emit(
          events.Submitted({ values: $.model.values }),
        );
  },
  Reset: ($) => $.set(initial($.props.defaultValues)),
});
type Update = Component.Update<
  typeof formSpec.model.Type,
  typeof formMessage.Type,
  typeof events.Type,
  typeof formSpec.props.Type
>;
export const formState = {
  init: definition.init(($) => initial($.props.defaultValues)),
  update: ($: Update, message: typeof formMessage.Type) => reducer($, message),
};

export function formBindings<M, V extends FormValues, Context, C>(
  options: FormOptions<M, V, Context, C>,
) {
  return {
    key: options.key,
    props: {
      defaultValues: options.defaultValues,
      resolver:
        options.resolver &&
        ((values: FormValues) => options.resolver?.({ ...options.defaultValues, ...values }) ?? {}),
      submitting: options.submitting,
    },
    onEmit: {
      Submitted: ({ values }: { values: FormValues }) =>
        options.onSubmit?.({ ...options.defaultValues, ...values }),
      Invalid: ({ errors }: { errors: FormErrors }) => options.onInvalid?.(errors),
    },
  };
}
export function fieldIds(id: string, name: string) {
  const formItemId = `${id}-${name}-form-item`;
  return {
    formItemId,
    formDescriptionId: `${formItemId}-description`,
    formMessageId: `${formItemId}-message`,
  };
}
