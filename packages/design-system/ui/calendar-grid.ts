import * as CalendarDates from '@repo/design-system/ui/calendar-dates';
import type { CalendarLib } from '@repo/design-system/ui/calendar-dates';
import * as CalendarMatchers from '@repo/design-system/ui/calendar-matchers';
import type { Matchers } from '@repo/design-system/ui/calendar-matchers';
import type {
  CalendarMode,
  CalendarSelection,
  CaptionLayout,
} from '@repo/design-system/ui/calendar-options';
import { getISOWeek } from 'date-fns';

// The calendar grid, as react-day-picker 9 computes it.

/** react-day-picker's `CalendarDay`; `key` is the day in its month's grid, in latin digits. */
export type CalendarDay = {
  readonly date: Date;
  readonly displayMonth: Date;
  readonly outside: boolean;
  readonly isoDate: string;
  readonly dateMonthId: string;
  readonly key: string;
};
export type CalendarWeek = {
  readonly weekNumber: number;
  readonly days: ReadonlyArray<CalendarDay>;
};
export type CalendarMonth = { readonly date: Date; readonly weeks: ReadonlyArray<CalendarWeek> };

/** The calendar's settings once read in its zone. */
export type GridConfig = {
  readonly lib: CalendarLib;
  readonly mode: CalendarMode | undefined;
  readonly numberOfMonths: number;
  readonly showOutsideDays: boolean;
  readonly today: Date;
  readonly disabled: Matchers | undefined;
  readonly hidden: Matchers | undefined;
  readonly modifiers: Readonly<globalThis.Record<string, Matchers>> | undefined;
  readonly startMonth: Date | undefined;
  readonly endMonth: Date | undefined;
  readonly month: Date | undefined;
  readonly defaultMonth: Date | undefined;
  /** Monday with `ISOWeek` or `broadcastCalendar`, else the prop's or the locale's. */
  readonly weekStartsOn: number;
  readonly ISOWeek: boolean;
  readonly broadcastCalendar: boolean;
  readonly timeZone: string | undefined;
  readonly captionLayout: CaptionLayout | undefined;
  readonly disableNavigation: boolean;
  readonly pagedNavigation: boolean;
  readonly reverseMonths: boolean;
  readonly fixedWeeks: boolean;
  readonly required: boolean;
  readonly min: number | undefined;
  readonly max: number | undefined;
  /** `onSelect` was given: the caller owns `selected`. */
  readonly controlled: boolean;
  readonly selected: CalendarSelection;
};

const makeDay = (lib: CalendarLib, date: Date, displayMonth: Date): CalendarDay => ({
  date,
  displayMonth,
  outside: !CalendarDates.isSameMonth(date, displayMonth),
  isoDate: lib.format(date, 'yyyy-MM-dd'),
  dateMonthId: lib.format(date, 'yyyy-MM'),
  key: `${CalendarDates.isoOf(date)}_${CalendarDates.monthIdOf(displayMonth)}`,
});

/** `getNavMonths`: a year dropdown with no bounds spans the 100 years up to the end of today's year. */
export function navBounds(config: GridConfig): readonly [Date | undefined, Date | undefined] {
  const years = config.captionLayout === 'dropdown' || config.captionLayout === 'dropdown-years';
  const { today } = config;
  let start = config.startMonth && CalendarDates.startOfMonth(config.startMonth);
  if (start === undefined && years) {
    start = CalendarDates.mk(today, today.getFullYear() - 100, 0, 1);
  }
  let end = config.endMonth && CalendarDates.endOfMonth(config.endMonth);
  if (end === undefined && years) {
    end = CalendarDates.mk(today, today.getFullYear(), 11, 31);
  }
  return [start && CalendarDates.startOfDay(start), end && CalendarDates.startOfDay(end)];
}

export function initialMonthOf(config: GridConfig): Date {
  const [navStart, navEnd] = navBounds(config);
  let initial = config.month ?? config.defaultMonth ?? config.today;
  if (navEnd && CalendarDates.diffMonths(navEnd, initial) < config.numberOfMonths - 1) {
    initial = CalendarDates.addMonths(navEnd, -(config.numberOfMonths - 1));
  }
  if (navStart && CalendarDates.diffMonths(initial, navStart) < 0) {
    initial = navStart;
  }
  return CalendarDates.startOfMonth(initial);
}

const startOfGridWeek = (config: GridConfig, date: Date) =>
  config.broadcastCalendar
    ? CalendarDates.startOfBroadcastWeek(date)
    : CalendarDates.startOfWeek(date, config.weekStartsOn);
const endOfGridWeek = (config: GridConfig, date: Date) =>
  config.broadcastCalendar
    ? CalendarDates.endOfBroadcastWeek(date)
    : CalendarDates.endOfWeek(date, config.weekStartsOn);

const weekNumberOf = (config: GridConfig, date: Date) =>
  config.ISOWeek ? getISOWeek(date) : config.lib.getWeek(date);

export function buildMonths(config: GridConfig, firstMonth: Date): ReadonlyArray<CalendarMonth> {
  const [, navEnd] = navBounds(config);
  const months: Date[] = [];
  for (let i = 0; i < config.numberOfMonths; i++) {
    const month = CalendarDates.addMonths(firstMonth, i);
    if (navEnd && month > navEnd) {
      break;
    }
    months.push(month);
  }
  const constraintWeekEnd = config.endMonth
    ? endOfGridWeek(config, CalendarDates.endOfMonth(config.endMonth))
    : undefined;
  const gridDays = config.broadcastCalendar ? 35 : 42;
  const grids = months.map((month): CalendarMonth => {
    const first = startOfGridWeek(config, month);
    const natural = config.broadcastCalendar
      ? CalendarDates.endOfBroadcastWeek(month)
      : CalendarDates.endOfWeek(CalendarDates.endOfMonth(month), config.weekStartsOn);
    const last = constraintWeekEnd && natural > constraintWeekEnd ? constraintWeekEnd : natural;
    const count = CalendarDates.diffDays(last, first) + 1;
    const total = config.fixedWeeks ? Math.max(count, gridDays) : count;
    const dates = globalThis.Array.from({ length: total }, (_, i) =>
      CalendarDates.addDays(first, i),
    );
    const weeks: CalendarWeek[] = [];
    for (let i = 0; i < dates.length; i += 7) {
      const week = dates.slice(i, i + 7);
      weeks.push({
        weekNumber: weekNumberOf(config, week[0] ?? first),
        days: week.map((date) => makeDay(config.lib, date, month)),
      });
    }
    return { date: month, weeks };
  });
  return config.reverseMonths ? grids.toReversed() : grids;
}

export const daysOf = (months: ReadonlyArray<CalendarMonth>) =>
  months.flatMap((month) => month.weeks.flatMap((week) => week.days));

export type Flags = globalThis.Record<string, boolean | undefined>;

/** `createGetModifiers`: a day's flags, then the custom `modifiers` in the order they first matched a day. */
export function createGetModifiers(config: GridConfig, days: ReadonlyArray<CalendarDay>) {
  const [navStart, navEnd] = navBounds(config);
  const computedNavStart = navStart && CalendarDates.startOfMonth(navStart);
  const computedNavEnd = navEnd && CalendarDates.endOfMonth(navEnd);
  const internal = {
    disabled: new Set<string>(),
    hidden: new Set<string>(),
    outside: new Set<string>(),
    today: new Set<string>(),
  };
  const custom = new Map<string, Set<string>>();
  for (const day of days) {
    const { date, outside } = day;
    const beforeStart = computedNavStart !== undefined && date < computedNavStart;
    const afterEnd = computedNavEnd !== undefined && date > computedNavEnd;
    if (outside) {
      internal.outside.add(day.key);
    }
    if (config.disabled !== undefined && CalendarMatchers.matches(date, config.disabled)) {
      internal.disabled.add(day.key);
    }
    if (
      (config.hidden !== undefined && CalendarMatchers.matches(date, config.hidden)) ||
      beforeStart ||
      afterEnd ||
      (!config.showOutsideDays && outside)
    ) {
      internal.hidden.add(day.key);
    }
    if (CalendarDates.isSameDay(date, config.today)) {
      internal.today.add(day.key);
    }
    for (const [name, value] of Object.entries(config.modifiers ?? {})) {
      if (CalendarMatchers.matches(date, value)) {
        custom.set(name, (custom.get(name) ?? new Set<string>()).add(day.key));
      }
    }
  }
  return (day: CalendarDay): Flags => {
    const flags: Flags = {
      focused: false,
      disabled: internal.disabled.has(day.key),
      hidden: internal.hidden.has(day.key),
      outside: internal.outside.has(day.key),
      today: internal.today.has(day.key),
    };
    for (const [name, keys] of custom) {
      flags[name] = keys.has(day.key);
    }
    return flags;
  };
}

const focusable = (m: Flags) => !m['disabled'] && !m['hidden'] && !m['outside'];

/** The day that takes the tab stop, as `calculateFocusTarget`. */
export function focusTargetOf(
  days: ReadonlyArray<CalendarDay>,
  getModifiers: (day: CalendarDay) => Flags,
  isSelected: (date: Date) => boolean,
  lastFocused: string | null,
): CalendarDay | undefined {
  let target: CalendarDay | undefined;
  let priority = -1;
  for (const day of days) {
    const mods = getModifiers(day);
    if (!focusable(mods)) {
      continue;
    }
    if (lastFocused !== null && day.key === lastFocused && priority < 2) {
      target = day;
      priority = 2;
    } else if (isSelected(day.date) && priority < 1) {
      target = day;
      priority = 1;
    } else if (mods['today'] && priority < 0) {
      target = day;
      priority = 0;
    }
  }
  return target ?? days.find((day) => focusable(getModifiers(day)));
}

export type MoveBy = 'day' | 'week' | 'month' | 'year' | 'startOfWeek' | 'endOfWeek';

const moves: globalThis.Record<MoveBy, (config: GridConfig, sign: number, from: Date) => Date> = {
  day: (_, sign, from) => CalendarDates.addDays(from, sign),
  week: (_, sign, from) => CalendarDates.addDays(from, 7 * sign),
  month: (_, sign, from) => CalendarDates.addMonths(from, sign),
  year: (_, sign, from) => CalendarDates.addYears(from, sign),
  startOfWeek: (config, _, from) => startOfGridWeek(config, from),
  endOfWeek: (config, _, from) => endOfGridWeek(config, from),
};

function movedDate(config: GridConfig, moveBy: MoveBy, sign: number, from: Date): Date {
  return moves[moveBy](config, sign, from);
}

/** `getNextFocus`: the next day a key moves to, past disabled and hidden days. */
export function nextFocusOf(
  config: GridConfig,
  moveBy: MoveBy,
  dir: 'before' | 'after',
  from: CalendarDay,
): CalendarDay | undefined {
  const [navStart, navEnd] = navBounds(config);
  let current = from;
  for (let attempt = 0; attempt <= 365; attempt++) {
    let date = movedDate(config, moveBy, dir === 'after' ? 1 : -1, current.date);
    if (dir === 'before' && navStart && date < navStart) {
      date = navStart;
    } else if (dir === 'after' && navEnd && date > navEnd) {
      date = navEnd;
    }
    const day = makeDay(config.lib, date, date);
    const blocked =
      (config.disabled !== undefined && CalendarMatchers.matches(date, config.disabled)) ||
      (config.hidden !== undefined && CalendarMatchers.matches(date, config.hidden));
    if (!blocked) {
      return day;
    }
    current = day;
  }
  return undefined;
}

export function previousMonthOf(config: GridConfig, first: Date): Date | undefined {
  if (config.disableNavigation) {
    return undefined;
  }
  const [navStart] = navBounds(config);
  const offset = config.pagedNavigation ? config.numberOfMonths : 1;
  const month = CalendarDates.startOfMonth(first);
  return navStart && CalendarDates.diffMonths(month, navStart) <= 0
    ? undefined
    : CalendarDates.addMonths(month, -offset);
}

export function nextMonthOf(config: GridConfig, first: Date): Date | undefined {
  if (config.disableNavigation) {
    return undefined;
  }
  const [, navEnd] = navBounds(config);
  const offset = config.pagedNavigation ? config.numberOfMonths : 1;
  const month = CalendarDates.startOfMonth(first);
  return navEnd && CalendarDates.diffMonths(navEnd, first) < config.numberOfMonths
    ? undefined
    : CalendarDates.addMonths(month, offset);
}

export function clampMonth(config: GridConfig, date: Date): Date {
  const [navStart, navEnd] = navBounds(config);
  const month = CalendarDates.startOfMonth(date);
  if (navStart && month < CalendarDates.startOfMonth(navStart)) {
    return CalendarDates.startOfMonth(navStart);
  }
  return navEnd && month > CalendarDates.startOfMonth(navEnd)
    ? CalendarDates.startOfMonth(navEnd)
    : month;
}

/** A day back from its key: `yyyy-MM-dd_yyyy-MM`, in the zone of the config. */
export function dayFromKey(config: GridConfig, key: string): CalendarDay {
  const [iso = '', monthId = ''] = key.split('_');
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  const [my = 1970, mm = 1] = monthId.split('-').map(Number);
  return makeDay(config.lib, config.lib.newDate(y, m - 1, d), config.lib.newDate(my, mm - 1, 1));
}
