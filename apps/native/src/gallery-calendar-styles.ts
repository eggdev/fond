import * as CalendarMatchers from '@repo/design-system/ui/calendar-matchers';
import type { CalendarSelection, DateRange } from '@repo/design-system/ui/calendar-options';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';

// What the native calendar demos share with the web ones: the fixed day, the
// date labels and the demo frame.

/** "Today" is fixed so the demos do not depend on the clock: 2026-12-15, local noon. */
export const today = new Date(2026, 11, 15, 12);

/** The range presets a caller offers, counted back from `today`: gallery copy, not the picker's. */
export const rangePresets = (day: Date) => {
  const back = (days: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() - days);
  return [
    { label: 'Last 7 days', range: { from: back(6), to: day } },
    { label: 'Last 30 days', range: { from: back(29), to: day } },
    {
      label: 'This month',
      range: { from: new Date(day.getFullYear(), day.getMonth(), 1), to: day },
    },
  ];
};

export const label = (date: Date | undefined) =>
  date === undefined ? 'none' : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

export const asDate = (value: CalendarSelection) => (value instanceof Date ? value : undefined);
export const asRange = (value: CalendarSelection): DateRange | undefined =>
  CalendarMatchers.isRange(value) ? value : undefined;
export const asDates = (value: CalendarSelection): ReadonlyArray<Date> | undefined =>
  globalThis.Array.isArray(value) ? value.filter((d) => d instanceof Date) : undefined;

/** `rounded-md border`. */
export const framed = (theme: NativePalette) => ({
  borderWidth: 1,
  borderColor: theme.line,
  borderRadius: 6.4,
});
export const caption = (theme: NativePalette) => ({
  fontSize: 12,
  lineHeight: 16,
  color: theme.fgMuted,
});
export const note = (theme: NativePalette) => ({
  fontSize: 14,
  lineHeight: 20,
  color: theme.fgMuted,
});
