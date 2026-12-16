import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixFloatingLabelMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Focused: {},
  Blurred: {},
});

export const ixFloatingLabelEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Focused: {},
  Blurred: {},
});

export const ixFloatingLabelSpec = {
  name: 'IxFloatingLabel',
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    text: Schema.String,
    focused: Schema.Boolean,
  }),
  message: ixFloatingLabelMessage,
  events: ixFloatingLabelEvents,
} as const;

export type IxFloatingLabelProps = typeof ixFloatingLabelSpec.props.Type;
export type IxFloatingLabelModel = typeof ixFloatingLabelSpec.model.Type;

export function deriveIxFloatingLabelState(
  props: IxFloatingLabelProps,
  model: IxFloatingLabelModel,
) {
  const text = props.value ?? model.text;
  const focused = model.focused && !props.disabled;
  return {
    text,
    length: text.length,
    focused,
    raised: focused || text.length > 0,
  };
}

type FloatingLabelInputType = 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
type FloatingLabelKeyboardType = 'default' | 'email-address' | 'phone-pad' | 'url';

const KEYBOARD_TYPES: Readonly<
  globalThis.Record<FloatingLabelInputType, FloatingLabelKeyboardType>
> = {
  text: 'default',
  email: 'email-address',
  password: 'default',
  search: 'default',
  tel: 'phone-pad',
  url: 'url',
};

export function floatingLabelKeyboardType(
  type: FloatingLabelInputType | undefined,
): FloatingLabelKeyboardType {
  return type === undefined ? 'default' : KEYBOARD_TYPES[type];
}
