import type { GanttChartLabels, GanttScale } from '@repo/design-system/ui/gantt-chart-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import * as SchedulingTime from '@repo/design-system/ui/scheduling-time';
import type { CalendarText } from '@repo/design-system/ui/scheduling-time';
import { Match } from 'effect';

// The gantt chart's time scales: the window each scale shows, its title and its step.

/** The scales, from the finest to the widest. */
export const ganttScales = [
  'day',
  'week',
  'month',
  'quarter',
  'year',
] as const satisfies ReadonlyArray<GanttScale>;
const quarterOf = (ms: number) => Math.floor(new Date(ms).getMonth() / 3) + 1;
/** "Q3 2026", in the caller's words. */
const quarterName = (labels: GanttChartLabels, t: CalendarText, ms: number) =>
  fillLabel(labels.quarterName, { quarter: quarterOf(ms), year: t.year(ms) });

export type Span = { readonly start: number; readonly end: number; readonly label: string };
const run = (
  from: number,
  to: number,
  advance: (ms: number) => number,
  name: (ms: number) => string,
) => {
  const spans: Span[] = [];
  for (let ms = from; ms < to; ms = advance(ms)) {
    spans.push({ start: ms, end: Math.min(advance(ms), to), label: name(ms) });
  }
  return spans;
};
const day = (ms: number) => SchedulingTime.shiftDays(ms, 1);
const week = (ms: number) => SchedulingTime.shiftDays(ms, 7);
const month = (ms: number) => SchedulingTime.shiftMonths(ms, 1);
const quarter = (ms: number) => SchedulingTime.shiftMonths(ms, 3);
const startOfQuarter = (ms: number) =>
  SchedulingTime.shiftMonths(SchedulingTime.monthStart(ms), -(new Date(ms).getMonth() % 3));

/** The timeline around an anchor day: heading spans over cells, and the width of one cell. */
export function windowOf(
  scale: GanttScale,
  anchor: number,
  t: CalendarText,
  labels: GanttChartLabels,
) {
  const weekLabel = t.short;
  const a = SchedulingTime.dayStart(anchor);
  const weekOf = SchedulingTime.weekStart(a, 0);
  return Match.value(scale).pipe(
    Match.when('day', () => {
      const start = SchedulingTime.shiftDays(a, -1);
      const end = SchedulingTime.shiftDays(a, 2);
      const hours = run(
        start,
        end,
        (ms) => SchedulingTime.atMinutes(ms, new Date(ms).getHours() * 60 + 60),
        t.hour,
      );
      return { start, end, cellPx: 56, cells: hours, groups: run(start, end, day, t.full) };
    }),
    Match.when('week', () => {
      const start = SchedulingTime.shiftDays(weekOf, -7);
      const end = SchedulingTime.shiftDays(start, 21);
      const days = run(start, end, day, t.weekdayDay);
      return { start, end, cellPx: 56, cells: days, groups: run(start, end, week, weekLabel) };
    }),
    Match.when('month', () => {
      const start = SchedulingTime.shiftDays(weekOf, -14);
      const end = SchedulingTime.shiftDays(start, 56);
      const days = run(start, end, day, t.weekdayDay);
      return { start, end, cellPx: 40, cells: days, groups: run(start, end, week, weekLabel) };
    }),
    Match.when('quarter', () => {
      const start = SchedulingTime.shiftMonths(startOfQuarter(a), -3);
      const end = SchedulingTime.shiftMonths(start, 9);
      const weeks = run(SchedulingTime.weekStart(start, 0), end, week, weekLabel).map((s) => ({
        ...s,
        start: Math.max(s.start, start),
      }));
      return {
        start,
        end,
        cellPx: 72,
        cells: weeks,
        groups: run(start, end, month, t.monthLong),
      };
    }),
    Match.when('year', () => {
      const start = SchedulingTime.shiftMonths(
        SchedulingTime.monthStart(a),
        -new Date(a).getMonth(),
      );
      const end = SchedulingTime.shiftMonths(start, 24);
      const quarters = run(start, end, quarter, (ms) => quarterName(labels, t, ms));
      return {
        start,
        end,
        cellPx: 80,
        cells: run(start, end, month, t.monthShort),
        groups: quarters,
      };
    }),
    Match.exhaustive,
  );
}

export const titleOf = (
  scale: GanttScale,
  anchor: number,
  t: CalendarText,
  labels: GanttChartLabels,
) =>
  Match.value(scale).pipe(
    Match.when('day', () => t.full(anchor)),
    Match.when('week', () => {
      const first = SchedulingTime.weekStart(anchor, 0);
      return t.range(first, SchedulingTime.shiftDays(first, 6));
    }),
    Match.when('month', () => t.monthYear(anchor)),
    Match.when('quarter', () => quarterName(labels, t, anchor)),
    Match.when('year', () => t.year(anchor)),
    Match.exhaustive,
  );
export const steppers: globalThis.Record<
  GanttScale,
  (anchor: number, direction: number) => number
> = {
  day: (anchor, direction) => SchedulingTime.shiftDays(anchor, direction),
  week: (anchor, direction) => SchedulingTime.shiftDays(anchor, 7 * direction),
  month: (anchor, direction) => SchedulingTime.shiftMonths(anchor, direction),
  quarter: (anchor, direction) => SchedulingTime.shiftMonths(anchor, 3 * direction),
  year: (anchor, direction) => SchedulingTime.shiftMonths(anchor, 12 * direction),
};
