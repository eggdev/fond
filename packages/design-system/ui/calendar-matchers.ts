import * as CalendarDates from '@repo/design-system/ui/calendar-dates';
import type {
  CalendarMode,
  CalendarSelection,
  DateRange,
  Matcher,
} from '@repo/design-system/ui/calendar-options';

// react-day-picker's matchers, ranges and selection rules.

export type Matchers = Matcher | ReadonlyArray<Matcher>;

const isDate = (value: unknown): value is Date => value instanceof Date;
const isDateList = (value: unknown): value is ReadonlyArray<Date> =>
  globalThis.Array.isArray(value) && value.every(isDate);
export const isRange = (value: unknown): value is DateRange =>
  typeof value === 'object' &&
  value !== null &&
  !isDate(value) &&
  !globalThis.Array.isArray(value) &&
  ('from' in value || 'to' in value);
const isMatcherList = (value: Matchers): value is ReadonlyArray<Matcher> =>
  globalThis.Array.isArray(value) && !isDateList(value);

/** Whether `date` is in the range; `excludeEnds` leaves out its first and last days. */
export function rangeIncludes(range: DateRange, date: Date, excludeEnds = false): boolean {
  const { from, to } = range;
  if (from && to) {
    const [start, end] = CalendarDates.diffDays(to, from) < 0 ? [to, from] : [from, to];
    const edge = excludeEnds ? 1 : 0;
    return CalendarDates.diffDays(date, start) >= edge && CalendarDates.diffDays(end, date) >= edge;
  }
  if (!excludeEnds && to) {
    return CalendarDates.isSameDay(to, date);
  }
  return !excludeEnds && from !== undefined && CalendarDates.isSameDay(from, date);
}

function matchesOne(date: Date, matcher: Matcher): boolean {
  if (typeof matcher === 'boolean') {
    return matcher;
  }
  if (typeof matcher === 'function') {
    return matcher(date);
  }
  if (isDate(matcher)) {
    return CalendarDates.isSameDay(date, matcher);
  }
  if (isDateList(matcher)) {
    return matcher.some((d) => CalendarDates.isSameDay(date, d));
  }
  if ('dayOfWeek' in matcher) {
    const { dayOfWeek } = matcher;
    return typeof dayOfWeek === 'number'
      ? dayOfWeek === date.getDay()
      : dayOfWeek.includes(date.getDay());
  }
  if ('before' in matcher || 'after' in matcher) {
    const before = 'before' in matcher ? matcher.before : undefined;
    const after = 'after' in matcher ? matcher.after : undefined;
    if (before && after) {
      const isDayBefore = CalendarDates.diffDays(before, date) > 0;
      const isDayAfter = CalendarDates.diffDays(after, date) < 0;
      return CalendarDates.diffDays(before, after) > 0
        ? isDayAfter && isDayBefore
        : isDayBefore || isDayAfter;
    }
    if (after) {
      return CalendarDates.diffDays(date, after) > 0;
    }
    return before !== undefined && CalendarDates.diffDays(before, date) > 0;
  }
  return isRange(matcher) && rangeIncludes(matcher, date);
}

/** Whether any matcher matches `date`. */
export const matches = (date: Date, matchers: Matchers): boolean =>
  isMatcherList(matchers) ? matchers.some((m) => matchesOne(date, m)) : matchesOne(date, matchers);

/** `convertMatchersToTimeZone`: the dates a matcher holds, read in the zone. */
function convertOne(matcher: Matcher, timeZone: string): Matcher {
  if (typeof matcher === 'boolean' || typeof matcher === 'function') {
    return matcher;
  }
  if (isDate(matcher)) {
    return CalendarDates.toZone(matcher, timeZone);
  }
  if (isDateList(matcher)) {
    return matcher.map((d) => CalendarDates.toZone(d, timeZone));
  }
  if ('dayOfWeek' in matcher) {
    return matcher;
  }
  const zone = (d: Date | undefined) =>
    d === undefined ? undefined : CalendarDates.toZone(d, timeZone);
  if ('before' in matcher && matcher.before !== undefined) {
    return { before: CalendarDates.toZone(matcher.before, timeZone), after: zone(matcher.after) };
  }
  if ('after' in matcher && matcher.after !== undefined) {
    return { after: CalendarDates.toZone(matcher.after, timeZone), before: zone(matcher.before) };
  }
  return isRange(matcher) ? { from: zone(matcher.from), to: zone(matcher.to) } : matcher;
}
export function convertMatchers(
  matchers: Matchers | undefined,
  timeZone: string | undefined,
): Matchers | undefined {
  if (matchers === undefined || timeZone === undefined) {
    return matchers;
  }
  return isMatcherList(matchers)
    ? matchers.map((m) => convertOne(m, timeZone))
    : convertOne(matchers, timeZone);
}

/** `toTimeZone` on the dates of a selection. */
export function zonedSelection(
  value: CalendarSelection,
  timeZone: string | undefined,
): CalendarSelection {
  if (timeZone === undefined || value === undefined) {
    return value;
  }
  if (isDate(value)) {
    return CalendarDates.toZone(value, timeZone);
  }
  if (isDateList(value)) {
    return value.map((d) => CalendarDates.toZone(d, timeZone));
  }
  if (isRange(value)) {
    return {
      from: value.from && CalendarDates.toZone(value.from, timeZone),
      to: value.to && CalendarDates.toZone(value.to, timeZone),
    };
  }
  return value;
}

/** Whether the selection holds `date`, read in the mode. */
export function isSelectedOn(
  mode: CalendarMode | undefined,
  value: CalendarSelection,
  date: Date,
): boolean {
  if (mode === 'single') {
    return isDate(value) && CalendarDates.isSameDay(value, date);
  }
  if (mode === 'multiple') {
    return isDateList(value) && value.some((d) => CalendarDates.isSameDay(d, date));
  }
  return mode === 'range' && isRange(value) && rangeIncludes(value, date);
}

/** A press on the open end of a range that has only its `from`. */
function extendRange(
  from: Date,
  date: Date,
  min: number,
  required: boolean,
): DateRange | undefined {
  if (!CalendarDates.isSameDay(from, date)) {
    return date < from ? { from: date, to: from } : { from, to: date };
  }
  if (min === 0) {
    return { from, to: date };
  }
  return required ? { from, to: undefined } : undefined;
}

/** A press on a range that has both ends. */
function reshapeRange(
  from: Date,
  to: Date,
  date: Date,
  min: number,
  required: boolean,
): DateRange | undefined {
  const onFrom = CalendarDates.isSameDay(from, date);
  const onTo = CalendarDates.isSameDay(to, date);
  if (onFrom && onTo) {
    return required ? { from, to } : undefined;
  }
  if (onFrom) {
    return { from, to: min > 0 ? undefined : date };
  }
  if (onTo) {
    return { from: date, to: min > 0 ? undefined : date };
  }
  return date < from ? { from: date, to } : { from, to: date };
}

function pressedRange(date: Date, initial: DateRange | undefined, min: number, required: boolean) {
  const { from, to } = initial ?? {};
  if (!from && !to) {
    return { from: date, to: min > 0 ? undefined : date };
  }
  if (from && !to) {
    return extendRange(from, date, min, required);
  }
  return from && to ? reshapeRange(from, to, date, min, required) : undefined;
}

/** react-day-picker's `addToRange`. */
function addToRange(
  date: Date,
  initial: DateRange | undefined,
  min = 0,
  max = 0,
  required = false,
): DateRange | undefined {
  const range = pressedRange(date, initial, min, required);
  if (range?.from && range.to) {
    const diff = CalendarDates.diffDays(range.to, range.from);
    if ((max > 0 && diff > max) || (min > 1 && diff < min)) {
      return { from: date, to: undefined };
    }
  }
  return range;
}

export type SelectRules = {
  readonly mode: CalendarMode | undefined;
  readonly required: boolean;
  readonly min: number | undefined;
  readonly max: number | undefined;
};

/** What react-day-picker's `useSingle`, `useMulti` and `useRange` pick for a pressed day, or `null` for no change. */
export function selectValue(
  rules: SelectRules,
  current: CalendarSelection,
  date: Date,
): { readonly value: CalendarSelection } | null {
  if (rules.mode === 'single') {
    const selected = isDate(current) ? current : undefined;
    return {
      value:
        !rules.required && selected && CalendarDates.isSameDay(date, selected) ? undefined : date,
    };
  }
  if (rules.mode === 'multiple') {
    const selected = isDateList(current) ? current : [];
    if (selected.some((d) => CalendarDates.isSameDay(d, date))) {
      if (selected.length === rules.min || (rules.required && selected.length === 1)) {
        return null;
      }
      return { value: selected.filter((d) => !CalendarDates.isSameDay(d, date)) };
    }
    return { value: selected.length === rules.max ? [date] : [...selected, date] };
  }
  if (rules.mode === 'range') {
    const range = isRange(current) ? current : undefined;
    return { value: addToRange(date, range, rules.min, rules.max, rules.required) };
  }
  return null;
}

/** A selection as epoch times, so a calendar that keeps its own selection keeps an encodable model. */
export type SelectionTimes =
  | number
  | ReadonlyArray<number>
  | { readonly from?: number | undefined; readonly to?: number | undefined }
  | undefined;
export function selectionToTimes(value: CalendarSelection): SelectionTimes {
  if (isDate(value)) {
    return value.getTime();
  }
  if (isDateList(value)) {
    return value.map((d) => d.getTime());
  }
  if (isRange(value)) {
    return { from: value.from?.getTime(), to: value.to?.getTime() };
  }
  return undefined;
}
export function selectionFromTimes(
  value: SelectionTimes,
  toDate: (time: number) => Date,
): CalendarSelection {
  if (typeof value === 'number') {
    return toDate(value);
  }
  if (globalThis.Array.isArray(value)) {
    return value.map(toDate);
  }
  if (value === undefined || typeof value !== 'object' || !('from' in value || 'to' in value)) {
    return undefined;
  }
  const { from, to } = value;
  return {
    from: from === undefined ? undefined : toDate(from),
    to: to === undefined ? undefined : toDate(to),
  };
}
