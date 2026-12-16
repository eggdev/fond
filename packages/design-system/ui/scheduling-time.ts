import * as CalendarDates from '@repo/design-system/ui/calendar-dates';
import * as DatePickerState from '@repo/design-system/ui/date-picker-state';

// The scheduling views' day arithmetic and their date words, shared by the
// event calendar and the gantt chart.

export const dayStart = (ms: number) => CalendarDates.startOfDay(new Date(ms)).getTime();
export const shiftDays = (ms: number, n: number) =>
  CalendarDates.addDays(new Date(ms), n).getTime();
export const shiftMonths = (ms: number, n: number) =>
  CalendarDates.addMonths(new Date(ms), n).getTime();
export const monthStart = (ms: number) => CalendarDates.startOfMonth(new Date(ms)).getTime();
export const weekStart = (ms: number, weekStartsOn: number) =>
  CalendarDates.startOfWeek(new Date(ms), weekStartsOn).getTime();
export const minutesOf = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};
export const atMinutes = (day: number, minutes: number) => {
  const d = new Date(day);
  d.setHours(0, minutes, 0, 0);
  return d.getTime();
};

function buildText(locale: string | undefined) {
  const fmt = (options: Intl.DateTimeFormatOptions) => {
    const f = new Intl.DateTimeFormat(locale, options);
    return (ms: number) => f.format(ms);
  };
  const range = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return {
    weekday: fmt({ weekday: 'short' }),
    weekdayLong: fmt({ weekday: 'long' }),
    monthShort: fmt({ month: 'short' }),
    monthLong: fmt({ month: 'long' }),
    monthYear: fmt({ month: 'long', year: 'numeric' }),
    day: fmt({ day: 'numeric' }),
    year: fmt({ year: 'numeric' }),
    full: fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    /** `Dec 4`. */
    short: fmt({ month: 'short', day: 'numeric' }),
    /** `Fri 4`. */
    weekdayDay: fmt({ weekday: 'short', day: 'numeric' }),
    /** `9:30 AM`. */
    time: fmt({ hour: 'numeric', minute: '2-digit' }),
    /** `9 AM`. */
    hour: fmt({ hour: 'numeric' }),
    /** `Dec 1 – 7, 2026`, as short as the two days allow. */
    range: (from: number, to: number) => DatePickerState.formatSpan(range, from, to),
  };
}
const texts = new Map<string, CalendarText>();

/** The calendar's date and time words in `locale`, such as `"de-DE"`; left out, the runtime's. Built once per locale. */
export function textFor(locale: string | undefined) {
  const tag = locale === undefined ? undefined : DatePickerState.knownLocale(locale);
  const key = tag ?? '';
  const known = texts.get(key);
  if (known !== undefined) {
    return known;
  }
  const text = buildText(tag);
  texts.set(key, text);
  return text;
}

export type CalendarText = ReturnType<typeof buildText>;

/** A grid's shape in pixels: its heading and its rows. The loading state keeps it, so nothing moves when data arrives. */
export type LoadingShape = { readonly head: number; readonly rows: number; readonly row: number };
