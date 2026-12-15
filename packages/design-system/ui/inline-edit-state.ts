import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const EditMessage = UiSchema.TaggedEnum({
  Edited: {},
  Typed: { value: Schema.String },
  Confirmed: {},
  Cancelled: {},
});
export const EditEvents = UiSchema.TaggedEnum({
  Confirmed: { value: Schema.String },
  Cancelled: {},
});
export const inlineEditSpec = {
  name: 'DesignSystemInlineEdit',
  props: Schema.Struct({
    value: Schema.String,
    placeholder: Schema.String,
    confirmLabel: Schema.String,
    cancelLabel: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
    inputClassName: Schema.optional(Schema.String),
    renderValue: Schema.optional(Schema.Any),
  }),
  model: Schema.Struct({ editing: Schema.Boolean, draft: Schema.String }),
  message: EditMessage,
  events: EditEvents,
} as const;
type Update = Component.Update<
  typeof inlineEditSpec.model.Type,
  typeof EditMessage.Type,
  typeof EditEvents.Type,
  typeof inlineEditSpec.props.Type
>;
export const inlineEditState = {
  init: ($: { readonly props: { readonly value: string } }) => ({
    editing: false,
    draft: $.props.value,
  }),
  update: ($: Update, m: typeof EditMessage.Type) => {
    const { model, props } = $;
    if (m._tag === 'Edited') {
      return props.disabled ? model : $.evolve({ editing: true, draft: props.value });
    }
    if (m._tag === 'Typed') {
      return $.evolve({ draft: m.value });
    }
    if (m._tag === 'Confirmed') {
      return $.evolve({ editing: false }).emit(EditEvents.Confirmed({ value: model.draft }));
    }
    return $.evolve({ editing: false, draft: props.value }).emit(EditEvents.Cancelled());
  },
};
