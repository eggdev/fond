import type { DateRange } from '@repo/design-system/ui/calendar-options';

/** A named range a caller offers beside the calendar, such as "Last 7 days". */
export type DateRangePreset = {
  readonly label: string;
  readonly range: { readonly from: Date; readonly to: Date };
};

/** The picker's generic words, in English by default. */
export type DateRangePickerLabels = {
  /** The trigger with no range. */
  readonly placeholder: string;
  /** The accessible name of the preset list. */
  readonly presets: string;
  readonly clear: string;
};

export const dateRangePickerLabels: DateRangePickerLabels = {
  placeholder: 'Pick a date range',
  presets: 'Presets',
  clear: 'Clear',
};

/** A button that opens a range calendar, with optional presets, in a popover (web) or a modal (native). */
export type DateRangePickerOptions<M> = {
  readonly key?: string | undefined;
  /** What the range is for, such as "Report period". It shows above the trigger, and the trigger's accessible name starts with it. */
  readonly label: string;
  /** The current day. The caller passes it in, so a view never reads the clock. */
  readonly today: Date;
  /** The chosen range. With `onChange` the caller owns it; without, it seeds the range the picker keeps. */
  readonly value?: DateRange | undefined;
  /** A day pick, a preset or Clear changed the range. */
  readonly onChange?: ((range: DateRange | undefined) => M | undefined) | undefined;
  readonly presets?: ReadonlyArray<DateRangePreset> | undefined;
  /** The first and last days a user can pick. */
  readonly min?: Date | undefined;
  readonly max?: Date | undefined;
  /** Months side by side. Default 2 on web, 1 on native. */
  readonly numberOfMonths?: number | undefined;
  /** A BCP 47 tag for the trigger's dates, such as `"de-DE"`. Default: the runtime's locale. */
  readonly locale?: string | undefined;
  readonly labels?: Partial<DateRangePickerLabels> | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
