import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const ChoiceMessage = UiSchema.TaggedEnum({ Pick: { item: Schema.String } });
const ChoiceEvents = UiSchema.TaggedEnum({ Changed: { values: Schema.Array(Schema.String) } });
export const choiceSpec = {
  name: 'ChoiceGroup',
  props: Schema.Struct({
    mode: Schema.Literals(['radio', 'single', 'multiple']),
    value: Schema.optional(Schema.Array(Schema.String)),
    defaultValue: Schema.optional(Schema.Array(Schema.String)),
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ values: Schema.Array(Schema.String) }),
  message: ChoiceMessage,
  events: ChoiceEvents,
} as const;
const definition = Component.define(choiceSpec);
type ChoiceUpdate = Component.Update<
  typeof choiceSpec.model.Type,
  typeof ChoiceMessage.Type,
  typeof ChoiceEvents.Type,
  typeof choiceSpec.props.Type
>;

export const choiceState = {
  init: definition.init(($) => ({ values: $.props.defaultValue ?? [] })),
  update: ($: ChoiceUpdate, { item }: typeof ChoiceMessage.Type) => {
    const { mode, value, disabled } = $.props;
    const current = value ?? $.model.values;
    const selected = current.includes(item);
    if (disabled || (selected && mode === 'radio')) {
      return $.model;
    }
    let values = [item];
    if (selected) {
      values = current.filter((old) => old !== item);
    } else if (mode === 'multiple') {
      values = [...current, item];
    }
    return (value === undefined ? $.evolve({ values }) : $).emit(ChoiceEvents.Changed({ values }));
  },
};
function asValues(value: string | ReadonlyArray<string> | undefined) {
  if (typeof value === 'string') {
    return value ? [value] : [];
  }
  return value;
}
export const radioProps = (options: {
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
}) => ({
  mode: 'radio' as const,
  value: options.value === undefined ? undefined : [options.value],
  defaultValue: options.defaultValue === undefined ? undefined : [options.defaultValue],
  disabled: options.disabled,
});
export const toggleProps = (options: {
  value?: string | ReadonlyArray<string>;
  defaultValue?: string | ReadonlyArray<string>;
  multiple?: boolean;
  type?: 'single' | 'multiple';
  disabled?: boolean;
}) => ({
  mode: options.multiple
    ? ('multiple' as const)
    : (options.type ??
      (globalThis.Array.isArray(options.value) ? ('multiple' as const) : ('single' as const))),
  value: asValues(options.value),
  defaultValue: asValues(options.defaultValue),
  disabled: options.disabled,
});
