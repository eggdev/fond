import type { TimePickerOptions } from '@repo/design-system/ui/calendar-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

// The time picker's state: hours 1-12, minutes and the period, in 24 hours
// as `HH:MM`. A caller that passes `value` and `onChange` owns the time; else
// `value` seeds the time the picker keeps. Each change emits the time.

const Period = Schema.Literals(['AM', 'PM']);

export const timePickerMessage = UiSchema.TaggedEnum({
  TypedHours: { value: Schema.String },
  TypedMinutes: { value: Schema.String },
  TogglePeriod: {},
});
export const timePickerEvents = UiSchema.TaggedEnum({ Changed: { value: Schema.String } });

export const timePickerSpec = {
  name: 'DesignSystemTimePicker',
  props: Schema.Struct({
    value: Schema.String,
    /** The caller owns `value`: the fields show it, not the picker's own time. */
    controlled: Schema.Boolean,
    labels: Schema.Struct({
      group: Schema.String,
      hours: Schema.String,
      minutes: Schema.String,
      am: Schema.String,
      pm: Schema.String,
    }),
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ hours: Schema.Number, minutes: Schema.Number, period: Period }),
  message: timePickerMessage,
  events: timePickerEvents,
} as const;

type Model = typeof timePickerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof timePickerMessage.Type,
  typeof timePickerEvents.Type,
  typeof timePickerSpec.props.Type
>;

/** The 24-hour `HH:MM` of a 12-hour time. */
export function timeOf(hours: number, minutes: number, period: Model['period']) {
  const hour24 = (hours % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

const parse = (value: string) => Math.trunc(Number(value));
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** A field's text: the number with two digits. */
export const twoDigits = (value: number) => String(value).padStart(2, '0');

/** The 12-hour fields of an `HH:MM` time in 24 hours. */
export function fieldsOf(value: string): Model {
  const [hourText = '', minuteText = '0'] = value.split(':');
  const hour = parse(hourText) % 12;
  return {
    hours: hour === 0 ? 12 : hour,
    minutes: parse(minuteText),
    period: parse(hourText || '12') >= 12 ? 'PM' : 'AM',
  };
}

/** The time on show: the caller's when it owns it, else the picker's own. */
export const shownTime = (props: typeof timePickerSpec.props.Type, model: Model) =>
  props.controlled ? fieldsOf(props.value) : model;

export const timePickerState = {
  init: ($: { readonly props: typeof timePickerSpec.props.Type }): Model => fieldsOf($.props.value),
  update: {
    TypedHours: ($: Update, { value }: { readonly value: string }) => {
      const now = shownTime($.props, $.model);
      const hours = clamp(parse(value) || 1, 1, 12);
      return $.evolve({ ...now, hours }).emit(
        timePickerEvents.Changed({ value: timeOf(hours, now.minutes, now.period) }),
      );
    },
    TypedMinutes: ($: Update, { value }: { readonly value: string }) => {
      const now = shownTime($.props, $.model);
      const minutes = clamp(parse(value) || 0, 0, 59);
      return $.evolve({ ...now, minutes }).emit(
        timePickerEvents.Changed({ value: timeOf(now.hours, minutes, now.period) }),
      );
    },
    TogglePeriod: ($: Update) => {
      if ($.props.disabled) {
        return $.model;
      }
      const now = shownTime($.props, $.model);
      const period = now.period === 'AM' ? 'PM' : 'AM';
      return $.evolve({ ...now, period }).emit(
        timePickerEvents.Changed({ value: timeOf(now.hours, now.minutes, period) }),
      );
    },
  },
};

/** The picker's generic words, in English by default. */
export const timePickerLabels = {
  group: 'Time',
  hours: 'Hours',
  minutes: 'Minutes',
  am: 'AM',
  pm: 'PM',
};

/** What the options hand the component as props. */
export const timePickerProps = <M>(options: TimePickerOptions<M>) => ({
  value: options.value ?? '12:00',
  controlled: options.value !== undefined && options.onChange !== undefined,
  labels: { ...timePickerLabels, ...options.labels },
  disabled: options.disabled === true,
  className: options.className,
});
