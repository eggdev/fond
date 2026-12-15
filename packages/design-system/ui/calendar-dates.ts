import { TZDate } from '@date-fns/tz';
import type {
  CalendarFormatters,
  CalendarLabels,
  CalendarLocale,
  DateLib,
  DateLibOptions,
} from '@repo/design-system/ui/calendar-options';
import type { Day } from 'date-fns';
import { format as formatDate, getWeek } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';

// Calendar dates: local time, or the zone's when a date is a `TZDate`, as
// react-day-picker 9 reads them.

/** `toTimeZone`: the same instant, read in the zone (reuses a TZDate already in it). */
export const toZone = (date: Date, timeZone: string): TZDate =>
  date instanceof TZDate && date.timeZone === timeZone ? date : new TZDate(date, timeZone);

/** A date from wall-clock fields, in the zone `ref` is in. */
export const mk = (ref: Date, year: number, month: number, day: number): Date =>
  ref instanceof TZDate ? new TZDate(year, month, day, ref.timeZone) : new Date(year, month, day);

export const startOfDay = (d: Date) => mk(d, d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) =>
  mk(d, d.getFullYear(), d.getMonth(), d.getDate() + n);
export const startOfMonth = (d: Date) => mk(d, d.getFullYear(), d.getMonth(), 1);
export const endOfMonth = (d: Date) => mk(d, d.getFullYear(), d.getMonth() + 1, 0);
/** date-fns `addMonths`: a day past the end of the target month clamps to its last day. */
export const addMonths = (d: Date, n: number) => {
  const target = mk(d, d.getFullYear(), d.getMonth() + n, 1);
  const last = mk(d, target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return mk(d, target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
};
export const addYears = (d: Date, n: number) => addMonths(d, n * 12);
export const startOfWeek = (d: Date, weekStartsOn: number) =>
  addDays(d, -((d.getDay() - weekStartsOn + 7) % 7));
export const endOfWeek = (d: Date, weekStartsOn: number) =>
  addDays(startOfWeek(d, weekStartsOn), 6);
export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();
export const isSameMonth = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
export const diffDays = (a: Date, b: Date) =>
  Math.round(
    (Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
      Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) /
      86_400_000,
  );
export const diffMonths = (a: Date, b: Date) =>
  (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth();

/** `startOfBroadcastWeek`: the Monday on or before the first of the date's month. */
export const startOfBroadcastWeek = (date: Date): Date => {
  const first = startOfMonth(date);
  const dayOfWeek = first.getDay();
  if (dayOfWeek === 1) {
    return first;
  }
  return addDays(first, dayOfWeek === 0 ? -6 : -(dayOfWeek - 1));
};
/** `getBroadcastWeeksInMonth`, as written there: 4 or 5 weeks. */
const broadcastWeeksInMonth = (month: Date): number => {
  const first = startOfMonth(month);
  const firstDayOfWeek = first.getDay() > 0 ? first.getDay() : 7;
  const start = addDays(month, -firstDayOfWeek + 1);
  const last = addDays(start, 5 * 7 - 1);
  return month.getMonth() === last.getMonth() ? 5 : 4;
};
export const endOfBroadcastWeek = (date: Date): Date =>
  addDays(startOfBroadcastWeek(date), broadcastWeeksInMonth(date) * 7 - 1);

const pad = (n: number, length = 2) => String(n).padStart(length, '0');
/** `yyyy-MM-dd` in latin digits, whatever the numerals. */
export const isoOf = (d: Date) =>
  `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthIdOf = (d: Date) => `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}`;

/** The locales whose month and year read year first (`DateLib.yearFirstLocales`). */
const yearFirst = new Set([
  'eu',
  'hu',
  'ja',
  'ja-Hira',
  'ja-JP',
  'ko',
  'ko-KR',
  'lt',
  'lt-LT',
  'lv',
  'lv-LV',
  'mn',
  'mn-MN',
  'zh',
  'zh-CN',
  'zh-HK',
  'zh-TW',
]);

const weekDays: ReadonlyArray<Day> = [0, 1, 2, 3, 4, 5, 6];

export type CalendarLib = DateLib & { readonly weekStartsOn: number };

/** react-day-picker's `DateLib` over date-fns, for one locale, week start, zone and numbering system. */
export function makeLib(
  locale: CalendarLocale | undefined,
  weekStartsOn: number | undefined,
  timeZone: string | undefined,
  numerals: string | undefined,
): CalendarLib {
  const merged: CalendarLocale = { ...enUS, ...locale };
  const options: DateLibOptions = { locale: merged, weekStartsOn, timeZone, numerals };
  const week = (weekStartsOn ?? merged.options?.weekStartsOn ?? 0) % 7;
  const dfOptions = { locale: merged, weekStartsOn: weekDays[week] ?? 0 };
  const digits = new Intl.NumberFormat('en-US', { numberingSystem: numerals ?? 'latn' });
  const replaceDigits = (input: string) =>
    input.replaceAll(/\d/gu, (digit) => digits.format(Number(digit)));
  const format = (date: Date, pattern: string) => {
    const formatted = formatDate(date, pattern, dfOptions);
    return numerals !== undefined && numerals !== 'latn' ? replaceDigits(formatted) : formatted;
  };
  const isYearFirst = merged.code !== undefined && yearFirst.has(merged.code);
  const formatMonthYear = (date: Date) => {
    if (isYearFirst) {
      return new Intl.DateTimeFormat(merged.code, {
        month: 'long',
        year: 'numeric',
        timeZone,
        numberingSystem: numerals,
      }).format(date);
    }
    return format(date, 'LLLL y');
  };
  return {
    options,
    weekStartsOn: week,
    format,
    formatNumber: (value) => replaceDigits(value.toString()),
    formatMonthYear,
    getMonthYearOrder: () => (isYearFirst ? 'year-first' : 'month-first'),
    newDate: (year, monthIndex, date) =>
      timeZone === undefined
        ? new Date(year, monthIndex, date)
        : new TZDate(year, monthIndex, date, timeZone),
    getWeek: (date) => getWeek(date, dfOptions),
  };
}

export const defaultFormatters: CalendarFormatters = {
  formatCaption: (month, _options, dateLib) => dateLib.formatMonthYear(month),
  formatDay: (date, _options, dateLib) => dateLib.format(date, 'd'),
  formatMonthDropdown: (month, dateLib) => dateLib.format(month, 'LLLL'),
  formatWeekNumber: (weekNumber, dateLib) =>
    dateLib.formatNumber(weekNumber < 10 ? `0${weekNumber}` : `${weekNumber}`),
  formatWeekNumberHeader: () => '',
  formatWeekdayName: (weekday, _options, dateLib) => dateLib.format(weekday, 'cccccc'),
  formatYearDropdown: (year, dateLib) => dateLib.format(year, 'yyyy'),
};

export const defaultLabels: CalendarLabels = {
  labelDayButton: (date, modifiers, _options, dateLib) => {
    const label = dateLib.format(date, 'PPPP');
    const withToday = modifiers['today'] ? `Today, ${label}` : label;
    return modifiers['selected'] ? `${withToday}, selected` : withToday;
  },
  labelGridcell: (date, modifiers, _options, dateLib) => {
    const label = dateLib.format(date, 'PPPP');
    return modifiers?.['today'] ? `Today, ${label}` : label;
  },
  labelGrid: (date, _options, dateLib) => dateLib.formatMonthYear(date),
  labelMonthDropdown: () => 'Choose the Month',
  labelNav: () => 'Navigation bar',
  labelNext: () => 'Go to the Next Month',
  labelPrevious: () => 'Go to the Previous Month',
  labelWeekday: (date, _options, dateLib) => dateLib.format(date, 'cccc'),
  labelWeekNumber: (weekNumber) => `Week ${weekNumber}`,
  labelWeekNumberHeader: () => 'Week Number',
  labelYearDropdown: () => 'Choose the Year',
};
