import type { NumberInputOptions, TagInputOptions } from '@repo/design-system/ui/field-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const Attributes = Schema.Record(Schema.String, Schema.UndefinedOr(Schema.String));
export const passwordMessage = UiSchema.TaggedEnum({ Toggled: {} });
export const passwordSpec = {
  name: 'DesignSystemPasswordInput',
  props: Schema.Struct({ attrs: Attributes, className: Schema.optional(Schema.String) }),
  model: Schema.Boolean,
  message: passwordMessage,
} as const;
export const passwordState = {
  init: () => false,
  update: { Toggled: ($: { readonly model: boolean }) => !$.model },
};

export const tagMessage = UiSchema.TaggedEnum({
  Focus: {},
  Typed: { input: Schema.String },
  Add: { input: Schema.optional(Schema.String) },
  Remove: { tag: Schema.String },
  RemoveLast: {},
});
const tagEvent = UiSchema.TaggedEnum({ Changed: { tags: Schema.Array(Schema.String) } });
export const tagSpec = {
  name: 'DesignSystemTagInput',
  props: Schema.Struct({
    value: Schema.Array(Schema.String),
    placeholder: Schema.String,
    maxTags: Schema.optional(Schema.Number),
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
    attrs: Attributes,
  }),
  model: Schema.Struct({ input: Schema.String }),
  message: tagMessage,
  events: tagEvent,
} as const;
export function tagBindings<M>(options: TagInputOptions<M>) {
  const {
    key,
    value = [],
    disabled = false,
    placeholder = 'Add tag...',
    attrs = {},
    className,
    maxTags,
    onChange,
  } = options;
  return {
    key,
    props: { value, disabled, placeholder, attrs, className, maxTags },
    onEmit: { Changed: ({ tags }: { tags: ReadonlyArray<string> }) => onChange?.([...tags]) },
  };
}
const tag = Component.define(tagSpec);
const reducer = tag.update({
  Focus: ($) => $.model,
  Typed: ($, { input }) => $.evolve({ input }),
  Add: ($, { input }) => {
    const { value, maxTags, disabled } = $.props;
    const trimmed = (input ?? $.model.input).trim();
    if (
      disabled ||
      !trimmed ||
      value.includes(trimmed) ||
      (maxTags !== undefined && value.length >= maxTags)
    ) {
      return $.model;
    }
    return $.evolve({ input: '' }).emit(tagEvent.Changed({ tags: [...value, trimmed] }));
  },
  Remove: ($, { tag: name }) =>
    $.props.disabled
      ? $.model
      : $.emit(tagEvent.Changed({ tags: $.props.value.filter((t) => t !== name) })),
  RemoveLast: ($) =>
    !$.props.disabled && !$.model.input && $.props.value.length
      ? $.emit(tagEvent.Changed({ tags: $.props.value.slice(0, -1) }))
      : $.model,
});
type Update = Component.Update<
  typeof tagSpec.model.Type,
  typeof tagMessage.Type,
  typeof tagEvent.Type,
  typeof tagSpec.props.Type
>;
export const tagState = {
  init: () => ({ input: '' }),
  update: ($: Update, message: typeof tagMessage.Type) => reducer($, message),
};

export function numberActions<M>(options: NumberInputOptions<M>) {
  const { value = 0, min, max, step = 1, variant, disabled = false, onChange } = options;
  const pill = variant === 'pill';
  const clamp = (next: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
  const stepBy = (direction: number) => {
    const next = value + step * direction;
    if (disabled || (!pill && next !== clamp(next))) {
      return;
    }
    return onChange?.(clamp(next));
  };
  const edit = (raw: string) => {
    const digits = pill ? raw.replaceAll(/\D/gu, '') : raw.trim();
    if (!digits) {
      return;
    }
    const next = Number(digits);
    if (disabled || !Number.isFinite(next) || (pill && min !== undefined && next < min)) {
      return;
    }
    return onChange?.(pill ? clamp(next) : next);
  };
  return {
    value,
    step,
    min,
    max,
    pill,
    disabled,
    stepBy,
    edit,
    atMin: disabled || (min !== undefined && value <= min),
    atMax: disabled || (max !== undefined && value >= max),
  };
}
