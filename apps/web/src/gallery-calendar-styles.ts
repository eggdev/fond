import * as CalendarMatchers from '@repo/design-system/ui/calendar-matchers';
import type { CalendarSelection, DateRange } from '@repo/design-system/ui/calendar-options';
import * as stylex from '@stylexjs/stylex';

// What the calendar demos share: the fixed day, the date labels and the
// Tailwind classes of the original demos as StyleX.

/** "Today" is fixed so screenshots do not depend on the clock: 2026-12-15, local noon. */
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

export const demo = stylex.create({
  /** `rounded-md border`. */
  framed: { borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--line)', borderRadius: 6.4 },
  row: { display: 'flex', alignItems: 'flex-start', gap: 32 },
  column: { display: 'flex', flexDirection: 'column', gap: 12 },
  /** `flex flex-col gap-2`. */
  cell: { display: 'flex', flexDirection: 'column', gap: 8 },
  wide: { gridColumn: 'span 2 / span 2' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    alignItems: 'start',
    gap: 24,
  },
  /** `text-xs text-muted-foreground`. */
  caption: { margin: 0, fontSize: 12, lineHeight: '16px', color: 'var(--fg-muted)' },
  /** `text-sm text-muted-foreground`. */
  note: { margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
});
