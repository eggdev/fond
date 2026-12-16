import * as CalendarDates from '@repo/design-system/ui/calendar-dates';
import type { CalendarLib } from '@repo/design-system/ui/calendar-dates';
import type {
  CalendarDay,
  CalendarMonth,
  CalendarWeek,
  Flags,
  GridConfig,
} from '@repo/design-system/ui/calendar-grid';
import * as CalendarGrid from '@repo/design-system/ui/calendar-grid';
import * as CalendarMatchers from '@repo/design-system/ui/calendar-matchers';
import type {
  CalendarFormatters,
  CalendarLabels,
  CalendarSelection,
} from '@repo/design-system/ui/calendar-options';
import type { CalendarSettings } from '@repo/design-system/ui/calendar-state';
import * as CalendarState from '@repo/design-system/ui/calendar-state';

// What both hosts draw: react-day-picker's render, as data.

export type DayView = {
  readonly day: CalendarDay;
  readonly modifiers: Flags;
  readonly text: string;
  /** The button's label (`labelDayButton`), or the cell's (`labelGridcell`) when days are not buttons. */
  readonly label: string;
  readonly tabStop: boolean;
};
type WeekView = {
  readonly week: CalendarWeek;
  readonly numberText: string;
  readonly numberLabel: string;
  readonly days: ReadonlyArray<DayView>;
};
type DropdownOption = {
  readonly value: number;
  readonly label: string;
  readonly disabled: boolean;
};
export type CaptionPart =
  | {
      readonly kind: 'select';
      readonly name: 'month' | 'year';
      readonly value: number;
      readonly label: string;
      readonly options: ReadonlyArray<DropdownOption>;
    }
  | { readonly kind: 'text'; readonly name: 'month' | 'year'; readonly text: string };
export type MonthView = {
  readonly month: CalendarMonth;
  readonly index: number;
  readonly caption: string;
  readonly gridLabel: string;
  /** The dropdown caption, in the locale's order; `undefined` for a label caption. */
  readonly dropdowns: ReadonlyArray<CaptionPart> | undefined;
  readonly weeks: ReadonlyArray<WeekView>;
};
type WeekdayView = { readonly key: string; readonly text: string; readonly label: string };

export type CalendarView = {
  readonly config: GridConfig;
  readonly lib: CalendarLib;
  readonly formatters: CalendarFormatters;
  readonly labels: CalendarLabels;
  readonly months: ReadonlyArray<MonthView>;
  readonly weekdays: ReadonlyArray<WeekdayView>;
  readonly weekNumberHeader: { readonly text: string; readonly label: string };
  readonly previousMonth: Date | undefined;
  readonly nextMonth: Date | undefined;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly navLabel: string;
  /** Days are buttons: a selection mode, or `onDayClick`. */
  readonly interactive: boolean;
  readonly selected: CalendarSelection;
};

type CalendarViewModel = {
  readonly month: number;
  readonly selected: Parameters<typeof CalendarState.selectionOf>[1];
  readonly focused: string | null;
  readonly lastFocused: string | null;
};

/** `getLabels`: a custom label, else the locale's (a string or a function), else the default. */
function resolveLabels(settings: CalendarSettings, lib: CalendarLib): CalendarLabels {
  const own = lib.options.locale.labels ?? {};
  const fromLocale = (name: keyof CalendarLabels) => {
    const value = own[name];
    return typeof value === 'string' ? () => value : undefined;
  };
  const pick = <K extends keyof CalendarLabels>(name: K): CalendarLabels[K] =>
    settings.labels?.[name] ?? fromLocale(name) ?? CalendarDates.defaultLabels[name];
  return {
    labelDayButton: pick('labelDayButton'),
    labelGridcell: pick('labelGridcell'),
    labelGrid: pick('labelGrid'),
    labelMonthDropdown: pick('labelMonthDropdown'),
    labelNav: pick('labelNav'),
    labelNext: pick('labelNext'),
    labelPrevious: pick('labelPrevious'),
    labelWeekday: pick('labelWeekday'),
    labelWeekNumber: pick('labelWeekNumber'),
    labelWeekNumberHeader: pick('labelWeekNumberHeader'),
    labelYearDropdown: pick('labelYearDropdown'),
  };
}

function captionParts(
  config: GridConfig,
  lib: CalendarLib,
  f: CalendarFormatters,
  labels: CalendarLabels,
  settings: CalendarSettings,
  month: Date,
): ReadonlyArray<CaptionPart> | undefined {
  const layout = config.captionLayout;
  if (layout === undefined || !layout.startsWith('dropdown')) {
    return undefined;
  }
  const [navStart, navEnd] = CalendarGrid.navBounds(config);
  const monthPart: CaptionPart =
    layout === 'dropdown' || layout === 'dropdown-months'
      ? {
          kind: 'select',
          name: 'month',
          value: month.getMonth(),
          label: labels.labelMonthDropdown(),
          options: globalThis.Array.from({ length: 12 }, (_, m) => {
            const date = CalendarDates.mk(month, month.getFullYear(), m, 1);
            return {
              value: m,
              label: f.formatMonthDropdown(date, lib),
              disabled:
                (navStart !== undefined && date < CalendarDates.startOfMonth(navStart)) ||
                (navEnd !== undefined && date > CalendarDates.startOfMonth(navEnd)),
            };
          }),
        }
      : { kind: 'text', name: 'month', text: f.formatMonthDropdown(month, lib) };
  const years: DropdownOption[] = [];
  if (navStart && navEnd) {
    for (let year = navStart.getFullYear(); year <= navEnd.getFullYear(); year++) {
      years.push({
        value: year,
        label: f.formatYearDropdown(CalendarDates.mk(month, year, 0, 1), lib),
        disabled: false,
      });
    }
  }
  const yearPart: CaptionPart =
    layout === 'dropdown' || layout === 'dropdown-years'
      ? {
          kind: 'select',
          name: 'year',
          value: month.getFullYear(),
          label: labels.labelYearDropdown(),
          options: settings.reverseYears === true ? years.toReversed() : years,
        }
      : { kind: 'text', name: 'year', text: f.formatYearDropdown(month, lib) };
  return lib.getMonthYearOrder() === 'year-first' ? [yearPart, monthPart] : [monthPart, yearPart];
}

/** Everything a host needs to draw the calendar from its settings and model. */
export function calendarView(settings: CalendarSettings, model: CalendarViewModel): CalendarView {
  const config = CalendarState.configOf(settings);
  const { lib } = config;
  const formatters: CalendarFormatters = {
    ...CalendarDates.defaultFormatters,
    ...settings.formatters,
  };
  const labels = resolveLabels(settings, lib);
  const first = CalendarState.firstMonthOf(config, model.month);
  const months = CalendarGrid.buildMonths(config, first);
  const days = CalendarGrid.daysOf(months);
  const selected = CalendarState.selectionOf(config, model.selected);
  const getModifiers = CalendarGrid.createGetModifiers(config, days);
  const isSelected = (date: Date) => CalendarMatchers.isSelectedOn(config.mode, selected, date);
  const focusTarget = CalendarGrid.focusTargetOf(days, getModifiers, isSelected, model.lastFocused);
  const interactive = config.mode !== undefined || settings.onDayClick !== undefined;
  const range =
    config.mode === 'range' && CalendarMatchers.isRange(selected) ? selected : undefined;
  const dayView = (day: CalendarDay): DayView => {
    const modifiers = getModifiers(day);
    modifiers['focused'] =
      !modifiers['hidden'] && model.focused !== null && model.focused === day.key;
    modifiers['selected'] = isSelected(day.date) || modifiers['selected'];
    if (range) {
      const { from, to } = range;
      modifiers['range_start'] = Boolean(from && to && CalendarDates.isSameDay(day.date, from));
      modifiers['range_end'] = Boolean(from && to && CalendarDates.isSameDay(day.date, to));
      modifiers['range_middle'] = CalendarMatchers.rangeIncludes(range, day.date, true);
    }
    return {
      day,
      modifiers,
      text: formatters.formatDay(day.date, lib.options, lib),
      label: interactive
        ? labels.labelDayButton(day.date, modifiers, lib.options, lib)
        : labels.labelGridcell(day.date, modifiers, lib.options, lib),
      tabStop: focusTarget?.key === day.key,
    };
  };
  const weekdayStart = config.broadcastCalendar
    ? CalendarDates.startOfBroadcastWeek(config.today)
    : CalendarDates.startOfWeek(config.today, config.weekStartsOn);
  const previousMonth = CalendarGrid.previousMonthOf(config, first);
  const nextMonth = CalendarGrid.nextMonthOf(config, first);
  return {
    config,
    lib,
    formatters,
    labels,
    months: months.map((month, index) => ({
      month,
      index,
      caption: formatters.formatCaption(month.date, lib.options, lib),
      gridLabel: labels.labelGrid(month.date, lib.options, lib),
      dropdowns: captionParts(config, lib, formatters, labels, settings, month.date),
      weeks: month.weeks.map((week) => ({
        week,
        numberText: formatters.formatWeekNumber(week.weekNumber, lib),
        numberLabel: labels.labelWeekNumber(week.weekNumber),
        days: week.days.map(dayView),
      })),
    })),
    weekdays: globalThis.Array.from({ length: 7 }, (_, i) => {
      const date = CalendarDates.addDays(weekdayStart, i);
      return {
        key: `weekday-${date.getDay()}`,
        text: formatters.formatWeekdayName(date, lib.options, lib),
        label: labels.labelWeekday(date, lib.options, lib),
      };
    }),
    weekNumberHeader: {
      text: formatters.formatWeekNumberHeader(),
      label: labels.labelWeekNumberHeader(),
    },
    previousMonth,
    nextMonth,
    previousLabel: labels.labelPrevious(previousMonth),
    nextLabel: labels.labelNext(nextMonth),
    navLabel: labels.labelNav(),
    interactive,
    selected,
  };
}
