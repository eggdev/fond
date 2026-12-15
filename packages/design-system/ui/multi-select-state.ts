import type { MultiSelectOptions } from '@repo/design-system/ui/select-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const multiSelectMessage = UiSchema.TaggedEnum({
  Toggle: { value: Schema.String },
  Remove: { value: Schema.String },
  Open: {},
  Close: {},
});
const event = UiSchema.TaggedEnum({ Changed: { value: Schema.Array(Schema.String) } });
export const multiSelectSpec = {
  name: 'DesignSystemMultiSelect',
  props: Schema.Struct({
    options: Schema.Array(
      Schema.Struct({
        value: Schema.String,
        label: Schema.String,
        disabled: Schema.optional(Schema.Boolean),
      }),
    ),
    value: Schema.Array(Schema.String),
    placeholder: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: multiSelectMessage,
  events: event,
} as const;
export const multiSelectState = {
  init: () => ({ open: false }),
  update: (
    $: Component.Update<
      typeof multiSelectSpec.model.Type,
      typeof multiSelectMessage.Type,
      typeof event.Type,
      typeof multiSelectSpec.props.Type
    >,
    m: typeof multiSelectMessage.Type,
  ) => {
    if (m._tag === 'Open' || m._tag === 'Close') {
      return $.props.disabled ? $.model : $.evolve({ open: m._tag === 'Open' });
    }
    if ($.props.disabled || !$.props.options.some((o) => o.value === m.value && !o.disabled)) {
      return $.model;
    }
    if (m._tag === 'Remove') {
      return $.emit(event.Changed({ value: $.props.value.filter((v) => v !== m.value) }));
    }
    const value = $.props.value.includes(m.value)
      ? $.props.value.filter((v) => v !== m.value)
      : [...$.props.value, m.value];
    return $.emit(event.Changed({ value }));
  },
};
export function multiSelectBindings<M>(o: MultiSelectOptions<M>) {
  return {
    key: o.key,
    props: {
      options: o.options,
      value: [...(o.value ?? [])],
      placeholder: o.placeholder ?? 'Select options…',
      disabled: o.disabled === true,
      className: o.className,
    },
    onEmit: {
      Changed: ({ value }: { readonly value: ReadonlyArray<string> }) => o.onChange?.([...value]),
    },
  };
}
