import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const navigationMenuMessage = UiSchema.TaggedEnum({
  /** `''` closes the open item. */
  SetValue: { value: Schema.String },
});
const events = UiSchema.TaggedEnum({ ValueChanged: { value: Schema.String } });

/** The props both hosts take: which items have a panel, and the controlled or default value. */
export const navigationMenuSpec = {
  name: 'DesignSystemNavigationMenu',
  props: Schema.Struct({
    values: Schema.Array(Schema.String),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    orientation: Schema.Literals(['horizontal', 'vertical']),
    rtl: Schema.Boolean,
    delay: Schema.Number,
    manual: Schema.Boolean,
    disableToggle: Schema.Boolean,
  }),
  model: Schema.Struct({ value: Schema.String }),
  message: navigationMenuMessage,
  events,
} as const;

type Update = Component.Update<
  typeof navigationMenuSpec.model.Type,
  typeof navigationMenuMessage.Type,
  typeof events.Type,
  typeof navigationMenuSpec.props.Type
>;

/** The open item is controlled when `value` is given and local when it is not, as Radix's is. */
export const navigationMenuState = {
  init: Component.define(navigationMenuSpec).init(($) => ({ value: $.props.defaultValue ?? '' })),
  update: {
    SetValue: ($: Update, { value }: { readonly value: string }) => {
      const shown = $.props.value ?? $.model.value;
      if (value === shown) {
        return $.model;
      }
      return ($.props.value === undefined ? $.evolve({ value }) : $).emit(
        events.ValueChanged({ value }),
      );
    },
  },
};

/** The props of a menu, from its options. */
export function navigationMenuProps(options: {
  readonly items: ReadonlyArray<{ readonly kind: string; readonly value: string }>;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly orientation?: 'horizontal' | 'vertical' | undefined;
  readonly dir?: 'ltr' | 'rtl' | undefined;
  readonly delayDuration?: number | undefined;
  readonly activationMode?: 'automatic' | 'manual' | undefined;
  readonly disableToggle?: boolean | undefined;
}) {
  return {
    values: options.items.filter((item) => item.kind === 'panel').map((item) => item.value),
    value: options.value,
    defaultValue: options.defaultValue,
    orientation: options.orientation ?? 'horizontal',
    rtl: options.dir === 'rtl',
    delay: options.delayDuration ?? 200,
    manual: options.activationMode === 'manual',
    disableToggle: options.disableToggle ?? true,
  } as const;
}
