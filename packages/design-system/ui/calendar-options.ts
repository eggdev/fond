import type { Locale } from 'date-fns';

/** The shared contract of the calendar family: react-day-picker's props, as shadcn's calendar passes them. */
export type DateRange = { readonly from?: Date | undefined; readonly to?: Date | undefined };

/** Which days a rule matches: react-day-picker's `Matcher`. */
export type Matcher =
  | boolean
  | Date
  | ReadonlyArray<Date>
  | DateRange
  | { readonly before: Date; readonly after?: Date | undefined }
  | { readonly after: Date; readonly before?: Date | undefined }
  | { readonly dayOfWeek: number | ReadonlyArray<number> }
  | ((date: Date) => boolean);

/** A date-fns locale, with react-day-picker's optional `labels`. */
export type CalendarLocale = Locale & {
  readonly labels?: Readonly<
    globalThis.Record<string, string | ((...args: ReadonlyArray<never>) => string)>
  >;
};

export type DayModifiers = Readonly<globalThis.Record<string, boolean | undefined>>;

export type DateLibOptions = {
  readonly locale: CalendarLocale;
  readonly weekStartsOn?: number | undefined;
  readonly timeZone?: string | undefined;
  readonly numerals?: string | undefined;
};

/** The part of react-day-picker's `DateLib` that formatters and labels get. */
export type DateLib = {
  readonly options: DateLibOptions;
  readonly format: (date: Date, pattern: string) => string;
  readonly formatNumber: (value: number | string) => string;
  readonly formatMonthYear: (date: Date) => string;
  readonly getMonthYearOrder: () => 'month-first' | 'year-first';
  readonly newDate: (year: number, monthIndex: number, date: number) => Date;
  readonly getWeek: (date: Date) => number;
};

export type CalendarFormatters = {
  readonly formatCaption: (month: Date, options: DateLibOptions, dateLib: DateLib) => string;
  readonly formatDay: (date: Date, options: DateLibOptions, dateLib: DateLib) => string;
  readonly formatMonthDropdown: (month: Date, dateLib: DateLib) => string;
  readonly formatWeekNumber: (weekNumber: number, dateLib: DateLib) => string;
  readonly formatWeekNumberHeader: () => string;
  readonly formatWeekdayName: (weekday: Date, options: DateLibOptions, dateLib: DateLib) => string;
  readonly formatYearDropdown: (year: Date, dateLib: DateLib) => string;
};

export type CalendarLabels = {
  readonly labelDayButton: (
    date: Date,
    modifiers: DayModifiers,
    options: DateLibOptions,
    dateLib: DateLib,
  ) => string;
  readonly labelGridcell: (
    date: Date,
    modifiers: DayModifiers | undefined,
    options: DateLibOptions,
    dateLib: DateLib,
  ) => string;
  readonly labelGrid: (date: Date, options: DateLibOptions, dateLib: DateLib) => string;
  readonly labelMonthDropdown: () => string;
  readonly labelNav: () => string;
  readonly labelNext: (month: Date | undefined) => string;
  readonly labelPrevious: (month: Date | undefined) => string;
  readonly labelWeekday: (date: Date, options: DateLibOptions, dateLib: DateLib) => string;
  readonly labelWeekNumber: (weekNumber: number) => string;
  readonly labelWeekNumberHeader: () => string;
  readonly labelYearDropdown: () => string;
};

export type CalendarMode = 'single' | 'multiple' | 'range';
export type CaptionLayout = 'label' | 'dropdown' | 'dropdown-months' | 'dropdown-years';
export type NavLayout = 'around' | 'after';
export type CalendarSelection = Date | ReadonlyArray<Date> | DateRange | undefined;
/** What a day callback hears of its event: the key of a key press, `""` for a pointer. */
export type CalendarDayEvent = { readonly key: string };
type DayCallback<M> = (
  date: Date,
  modifiers: DayModifiers,
  event: CalendarDayEvent,
) => M | undefined;
/** A style a modifier, a part or the root adds: React's style object (numbers are pixels). */
export type CalendarStyle = Readonly<globalThis.Record<string, string | number>>;

/**
 * The calendar's options on both hosts. `Components` is the host's set of
 * part views, `FooterView` a footer it draws and `Style` a style it takes
 * (web: React's style object, native: a native style), so a caller can draw
 * parts in the host's own vocabulary.
 */
export type CalendarOptions<M, Components = never, FooterView = never, Style = CalendarStyle> = {
  readonly key?: string | undefined;
  /** The current day. Clutch passes it in, so a view never reads the clock. */
  readonly today: Date;
  readonly mode?: CalendarMode | undefined;
  readonly selected?: CalendarSelection;
  /** With `onSelect` the caller owns `selected`; without it the calendar keeps the selection. */
  readonly onSelect?:
    | ((
        selected: CalendarSelection,
        triggerDate: Date,
        modifiers: DayModifiers,
        event: CalendarDayEvent,
      ) => M | undefined)
    | undefined;
  readonly month?: Date | undefined;
  readonly defaultMonth?: Date | undefined;
  readonly onMonthChange?: ((month: Date) => M | undefined) | undefined;
  readonly numberOfMonths?: number | undefined;
  /** Default `true`, shadcn's. */
  readonly showOutsideDays?: boolean | undefined;
  readonly disabled?: Matcher | ReadonlyArray<Matcher> | undefined;
  readonly hidden?: Matcher | ReadonlyArray<Matcher> | undefined;
  readonly modifiers?:
    | Readonly<globalThis.Record<string, Matcher | ReadonlyArray<Matcher>>>
    | undefined;
  /** Web: classes a modifier adds to its day cell. Native: ignored, use `modifiersStyles`. */
  readonly modifiersClassNames?: Readonly<globalThis.Record<string, string>> | undefined;
  readonly modifiersStyles?: Readonly<globalThis.Record<string, Style>> | undefined;
  readonly startMonth?: Date | undefined;
  readonly endMonth?: Date | undefined;
  readonly weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  readonly ISOWeek?: boolean | undefined;
  readonly broadcastCalendar?: boolean | undefined;
  /** An IANA time zone: the calendar reads every date in it and hands out `TZDate`s. */
  readonly timeZone?: string | undefined;
  /** The numbering system of formatted numbers: `"latn"` (default), `"arab"`, `"deva"`... */
  readonly numerals?: string | undefined;
  readonly showWeekNumber?: boolean | undefined;
  readonly locale?: CalendarLocale | undefined;
  readonly lang?: string | undefined;
  readonly dir?: 'ltr' | 'rtl' | undefined;
  readonly captionLayout?: CaptionLayout | undefined;
  readonly navLayout?: NavLayout | undefined;
  readonly hideNavigation?: boolean | undefined;
  readonly hideWeekdays?: boolean | undefined;
  readonly disableNavigation?: boolean | undefined;
  readonly pagedNavigation?: boolean | undefined;
  readonly reverseMonths?: boolean | undefined;
  readonly reverseYears?: boolean | undefined;
  /** Slide the weeks and fade the caption on a month change. */
  readonly animate?: boolean | undefined;
  readonly footer?: string | FooterView | undefined;
  readonly fixedWeeks?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly id?: string | undefined;
  /** Web: classes for the root, after the border and padding. */
  readonly className?: string | undefined;
  readonly style?: Style | undefined;
  /** Styles by part name (`day`, `caption_label`, `nav`, `weekday`...). */
  readonly styles?: Readonly<globalThis.Record<string, Style>> | undefined;
  /** The host's part views, keyed like react-day-picker's components. */
  readonly components?: Components | undefined;
  readonly formatters?: Partial<CalendarFormatters> | undefined;
  readonly labels?: Partial<CalendarLabels> | undefined;
  readonly onDayClick?: DayCallback<M> | undefined;
  readonly onDayFocus?: ((date: Date, modifiers: DayModifiers) => M | undefined) | undefined;
  readonly onDayBlur?: ((date: Date, modifiers: DayModifiers) => M | undefined) | undefined;
  readonly onDayKeyDown?: DayCallback<M> | undefined;
  readonly onDayMouseEnter?: DayCallback<M> | undefined;
  readonly onDayMouseLeave?: DayCallback<M> | undefined;
  readonly onPrevClick?: ((month: Date) => M | undefined) | undefined;
  readonly onNextClick?: ((month: Date) => M | undefined) | undefined;
};

/** A date button that opens a calendar in a popover (web) or a modal (native). */
export type DatePickerOptions<M> = {
  readonly key?: string | undefined;
  readonly today: Date;
  readonly value?: Date | undefined;
  readonly onChange?: ((date: Date | undefined) => M | undefined) | undefined;
  /** Default `"Pick a date"`. */
  readonly placeholder?: string | undefined;
  /**
   * A BCP 47 tag for the button's date, such as `"de-DE"`. Default English; a
   * tag the runtime does not know falls back to English. The month grid keeps
   * the calendar's own date-fns `locale`.
   */
  readonly locale?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};

/** An `HH:MM` field with an AM/PM toggle. */
export type TimePickerOptions<M> = {
  readonly key?: string | undefined;
  /** The time, `HH:MM` in 24 hours. With `onChange` the caller owns it; without, it seeds the picker's own. Default `"12:00"`. */
  readonly value?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  /** The group's name and the fields' generic words, in English by default. */
  readonly labels?:
    | Partial<{
        readonly group: string;
        readonly hours: string;
        readonly minutes: string;
        readonly am: string;
        readonly pm: string;
      }>
    | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
