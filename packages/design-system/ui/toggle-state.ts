import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ToggleMessage = UiSchema.TaggedEnum({ Pressed: {} });
export const ToggleEvent = UiSchema.TaggedEnum({ Changed: { pressed: Schema.Boolean } });
export const toggleSpec = {
  name: 'DesignSystemToggle',
  props: Schema.Struct({
    pressed: Schema.optional(Schema.Boolean),
    defaultPressed: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    variant: Schema.optional(Schema.Literals(['default', 'outline'])),
    size: Schema.optional(Schema.Literals(['default', 'sm', 'lg'])),
    className: Schema.optional(Schema.String),
    attrs: Schema.optional(Schema.Record(Schema.String, Schema.UndefinedOr(Schema.String))),
  }),
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: ToggleMessage,
  events: ToggleEvent,
  slots: ['label'],
} as const;
