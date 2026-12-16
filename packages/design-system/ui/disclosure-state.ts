import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const disclosureMessage = UiSchema.TaggedEnum({ Toggle: { item: Schema.String } });
export const disclosureEvent = UiSchema.TaggedEnum({
  Change: { value: Schema.Array(Schema.String) },
});

export const disclosureSpec = {
  name: 'DesignSystemDisclosure',
  props: Schema.Struct({
    multiple: Schema.Boolean,
    collapsible: Schema.Boolean,
    disabled: Schema.optional(Schema.Boolean),
    value: Schema.optional(Schema.Array(Schema.String)),
    defaultValue: Schema.optional(Schema.Array(Schema.String)),
  }),
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: disclosureMessage,
  events: disclosureEvent,
} as const;

export function valueArray(value: string | ReadonlyArray<string> | undefined) {
  if (typeof value !== 'string') {
    return value;
  }
  return value ? [value] : [];
}

export function toggleDisclosure(
  props: typeof disclosureSpec.props.Type,
  model: typeof disclosureSpec.model.Type,
  item: string,
) {
  const value = props.value ?? model.value;
  if (props.disabled || (!props.multiple && !props.collapsible && value.includes(item))) {
    return;
  }
  if (value.includes(item)) {
    return value.filter((entry) => entry !== item);
  }
  return props.multiple ? [...value, item] : [item];
}

export function collapsibleValue(open: boolean | undefined) {
  if (open === undefined) {
    return;
  }
  return open ? ['panel'] : [];
}
export const disclosureChevron = [['path', { d: 'm6 9 6 6 6-6' }]] as const;
