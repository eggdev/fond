import type { ComboboxOptions } from '@repo/design-system/ui/select-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const comboboxMessage = UiSchema.TaggedEnum({
  Open: {},
  Close: {},
  Query: { value: Schema.String },
  Pick: { value: Schema.String },
});
const changed = UiSchema.TaggedEnum({ Changed: { value: Schema.String } });
export const comboboxSpec = {
  name: 'DesignSystemCombobox',
  props: Schema.Struct({
    options: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    placeholder: Schema.String,
    searchPlaceholder: Schema.String,
    emptyText: Schema.String,
    label: Schema.String,
    cancelLabel: Schema.String,
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.optional(Schema.Boolean),
    error: Schema.optional(Schema.String),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ open: Schema.Boolean, query: Schema.String, value: Schema.String }),
  message: comboboxMessage,
  events: changed,
} as const;
/** The pick a combobox shows: the controlled one, or the one it keeps. */
export const comboboxValue = (
  props: typeof comboboxSpec.props.Type,
  model: typeof comboboxSpec.model.Type,
) => props.value ?? model.value;

export const comboboxState = {
  init: ($: { readonly props: typeof comboboxSpec.props.Type }) => ({
    open: false,
    query: '',
    value: $.props.defaultValue ?? '',
  }),
  update: (
    $: Component.Update<
      typeof comboboxSpec.model.Type,
      typeof comboboxMessage.Type,
      typeof changed.Type,
      typeof comboboxSpec.props.Type
    >,
    m: typeof comboboxMessage.Type,
  ) => {
    if (m._tag === 'Open') {
      return $.props.disabled === true ? $.model : $.evolve({ open: true, query: '' });
    }
    if (m._tag === 'Close') {
      return $.evolve({ open: false, query: '' });
    }
    if (m._tag === 'Query') {
      return $.evolve({ query: m.value });
    }
    if (!$.props.options.some((o) => o.value === m.value)) {
      return $.model;
    }
    const value = comboboxValue($.props, $.model) === m.value ? '' : m.value;
    return $.emit(changed.Changed({ value })).evolve({
      value: $.props.value === undefined ? value : $.model.value,
      open: false,
      query: '',
    });
  },
};

/** The props and events a combobox binds from its options, with the generic words' defaults. */
export function comboboxBindings<M>(options: ComboboxOptions<M>) {
  return {
    key: options.key,
    props: {
      options: options.options.map((x) => ({ value: x.value, label: x.label })),
      placeholder: options.placeholder ?? 'Select…',
      searchPlaceholder: options.searchPlaceholder ?? 'Search…',
      emptyText: options.emptyText ?? 'No results.',
      label: options.label,
      cancelLabel: options.labels?.cancel ?? 'Cancel',
      value: options.value,
      defaultValue: options.defaultValue,
      disabled: options.disabled,
      error: options.error,
      className: options.className,
    },
    onEmit: { Changed: ({ value }: { readonly value: string }) => options.onChange?.(value) },
  };
}
