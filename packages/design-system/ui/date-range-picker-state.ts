import * as CalendarMatchers from '@repo/design-system/ui/calendar-matchers';
import type {
  CalendarSelection,
  DateRange,
  Matcher,
} from '@repo/design-system/ui/calendar-options';
import * as DatePickerState from '@repo/design-system/ui/date-picker-state';
import { dateRangePickerLabels } from '@repo/design-system/ui/date-range-picker-options';
import type {
  DateRangePickerLabels,
  DateRangePickerOptions,
} from '@repo/design-system/ui/date-range-picker-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const DateSchema = Schema.declare((input): input is Date => input instanceof Date);
const RangeSchema = Schema.Struct({
  from: Schema.UndefinedOr(DateSchema),
  to: Schema.UndefinedOr(DateSchema),
});

export const dateRangePickerMessage = UiSchema.TaggedEnum({
  /** The calendar or Clear picked `range`; the months on view stay put. */
  Picked: { range: Schema.UndefinedOr(RangeSchema) },
  /** A preset picked `range` and brings its first day into view. */
  Preset: { range: Schema.Struct({ from: DateSchema, to: DateSchema }) },
  /** The calendar paged to `month`. */
  Paged: { month: DateSchema },
  /** Native opens and closes its modal; the web popover keeps its own open state. */
  SetOpen: { open: Schema.Boolean },
});

const dateRangePickerEvents = UiSchema.TaggedEnum({
  Changed: { range: Schema.UndefinedOr(RangeSchema) },
});

export const dateRangePickerSpec = {
  name: 'DesignSystemDateRangePicker',
  props: Schema.Struct({
    label: Schema.String,
    today: DateSchema,
    value: Schema.UndefinedOr(RangeSchema),
    /** The caller hears changes and owns `value`. */
    controlled: Schema.Boolean,
    presets: Schema.Array(
      Schema.Struct({
        label: Schema.String,
        range: Schema.Struct({ from: DateSchema, to: DateSchema }),
      }),
    ),
    min: Schema.UndefinedOr(DateSchema),
    max: Schema.UndefinedOr(DateSchema),
    numberOfMonths: Schema.UndefinedOr(Schema.Number),
    locale: Schema.UndefinedOr(Schema.String),
    labels: Schema.Struct({
      placeholder: Schema.String,
      presets: Schema.String,
      clear: Schema.String,
    }),
    disabled: Schema.Boolean,
    className: Schema.String,
  }),
  model: Schema.Struct({
    /** The range an uncontrolled picker keeps, seeded from `value`. */
    range: Schema.UndefinedOr(RangeSchema),
    /** The first month on view. */
    month: DateSchema,
    /** Native: the modal is open. */
    open: Schema.Boolean,
  }),
  message: dateRangePickerMessage,
  events: dateRangePickerEvents,
} as const;

type Model = typeof dateRangePickerSpec.model.Type;
type Props = typeof dateRangePickerSpec.props.Type;
type Update = Component.Update<
  Model,
  typeof dateRangePickerMessage.Type,
  typeof dateRangePickerEvents.Type,
  Props
>;

export const dateRangePickerState = {
  init: Component.define(dateRangePickerSpec).init(($): Model => ({
    range: $.props.value,
    month: $.props.value?.from ?? $.props.today,
    open: false,
  })),
  update: {
    Picked: ($: Update, { range }: { readonly range: DateRange | undefined }) => {
      const next = range === undefined ? undefined : { from: range.from, to: range.to };
      return $.evolve({ range: next }).emit(dateRangePickerEvents.Changed({ range: next }));
    },
    Preset: (
      $: Update,
      { range }: { readonly range: { readonly from: Date; readonly to: Date } },
    ) => $.evolve({ range, month: range.from }).emit(dateRangePickerEvents.Changed({ range })),
    Paged: ($: Update, { month }: { readonly month: Date }) => $.evolve({ month }),
    SetOpen: ($: Update, { open }: { readonly open: boolean }) =>
      $.props.disabled && open ? $.model : $.evolve({ open }),
  },
};

/** The range on show: the caller's when it owns it, else the picker's own. */
export const shownRange = (props: Props, model: Model) =>
  props.controlled ? props.value : model.range;

/** The days outside `min` and `max`, as calendar matchers. */
export function rangeLimits(min: Date | undefined, max: Date | undefined): ReadonlyArray<Matcher> {
  return [
    ...(min === undefined ? [] : [{ before: min }]),
    ...(max === undefined ? [] : [{ after: max }]),
  ];
}

/** The calendar's selection as a range; a range calendar hands out nothing else. */
export const asPickedRange = (selected: CalendarSelection) =>
  CalendarMatchers.isRange(selected) ? { from: selected.from, to: selected.to } : undefined;

/** The trigger's text: "Jan 20 – Feb 9, 2026" in the caller's locale (English for an unknown tag), or the placeholder. */
export function formatDateRange(
  range: DateRange | undefined,
  locale: string | undefined,
  labels: DateRangePickerLabels,
) {
  const format = new Intl.DateTimeFormat(DatePickerState.knownLocale(locale), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (range?.from === undefined) {
    return labels.placeholder;
  }
  return range.to === undefined
    ? format.format(range.from)
    : DatePickerState.formatSpan(format, range.from, range.to);
}

/** Whether `range` spans exactly the days of `preset`. */
export const isPresetRange = (range: DateRange | undefined, preset: DateRange) =>
  range?.from?.toDateString() === preset.from?.toDateString() &&
  range?.to?.toDateString() === preset.to?.toDateString();

/** What the options hand the component as props. */
export const dateRangePickerProps = <M>(options: DateRangePickerOptions<M>): Props => ({
  label: options.label,
  today: options.today,
  value:
    options.value === undefined ? undefined : { from: options.value.from, to: options.value.to },
  controlled: options.onChange !== undefined,
  presets: (options.presets ?? []).map((p) => ({ label: p.label, range: { ...p.range } })),
  min: options.min,
  max: options.max,
  numberOfMonths: options.numberOfMonths,
  locale: options.locale,
  labels: { ...dateRangePickerLabels, ...options.labels },
  disabled: options.disabled === true,
  className: options.className ?? '',
});
