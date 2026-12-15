import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

/** One entry of the country list. */
export type Country = { readonly code: string; readonly dial: string; readonly name: string };
export const countries: ReadonlyArray<Country> = [
  { code: 'US', dial: '+1', name: 'United States' },
  { code: 'GB', dial: '+44', name: 'United Kingdom' },
  { code: 'AU', dial: '+61', name: 'Australia' },
  { code: 'CA', dial: '+1', name: 'Canada' },
  { code: 'DE', dial: '+49', name: 'Germany' },
  { code: 'FR', dial: '+33', name: 'France' },
  { code: 'IN', dial: '+91', name: 'India' },
  { code: 'JP', dial: '+81', name: 'Japan' },
  { code: 'BR', dial: '+55', name: 'Brazil' },
  { code: 'MX', dial: '+52', name: 'Mexico' },
];
/** The country with this code, or the first of the list. */
export const countryOf = (code: string): Country =>
  countries.find((c) => c.code === code) ?? countries[0] ?? { code: 'US', dial: '+1', name: '' };

export const PhoneMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Selected: { code: Schema.String },
  Typed: { value: Schema.String },
  /** A press outside the control, or on the backdrop of the native list. */
  PressedOutside: {},
});
export const PhoneEvents = UiSchema.TaggedEnum({ Changed: { value: Schema.String } });
export const phoneInputSpec = {
  name: 'DesignSystemPhoneInput',
  props: Schema.Struct({
    value: Schema.String,
    defaultCountry: Schema.String,
    placeholder: Schema.String,
    label: Schema.optional(Schema.String),
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ open: Schema.Boolean, country: Schema.String }),
  message: PhoneMessage,
  events: PhoneEvents,
} as const;
type Update = Component.Update<
  typeof phoneInputSpec.model.Type,
  typeof PhoneMessage.Type,
  typeof PhoneEvents.Type,
  typeof phoneInputSpec.props.Type
>;
export const phoneInputState = {
  init: ($: { readonly props: { readonly defaultCountry: string } }) => ({
    open: false,
    country: countryOf($.props.defaultCountry).code,
  }),
  update: ($: Update, m: typeof PhoneMessage.Type) => {
    const { model, props } = $;
    if (m._tag === 'Toggled') {
      return props.disabled && !model.open ? model : $.evolve({ open: !model.open });
    }
    if (m._tag === 'Selected') {
      return $.evolve({ country: m.code, open: false });
    }
    if (m._tag === 'Typed') {
      return $.emit(PhoneEvents.Changed({ value: m.value }));
    }
    return model.open ? $.evolve({ open: false }) : model;
  },
};
