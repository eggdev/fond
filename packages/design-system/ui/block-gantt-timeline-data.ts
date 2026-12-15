import type { Hue } from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

/** Day 0 is Monday, October 19, 2026. */
const GANTT_ORIGIN = Date.UTC(2026, 9, 19);
/** The chart covers days 0 to 73, through December 31. */
export const GANTT_TOTAL_DAYS = 74;
/** Noon on Wednesday, November 11, 2026, as a day count from the origin. */
export const GANTT_TODAY = 23.5;
/** The shortest a task can be, in days. */
export const GANTT_MIN_DAYS = 2;
export const GANTT_ROW_REM = 2.25;
export const GANTT_ROW_PX = 36;

export const GanttZoom = Schema.Literals(['day', 'week', 'month']);
export type GanttZoom = typeof GanttZoom.Type;

export const GANTT_ZOOMS: ReadonlyArray<GanttZoom> = ['day', 'week', 'month'];

/** Rem per day at each zoom. */
export const GANTT_REM_PER_DAY: Readonly<globalThis.Record<GanttZoom, number>> = {
  day: 2.25,
  week: 0.9,
  month: 0.4,
};

export const GANTT_PX_PER_DAY: Readonly<globalThis.Record<GanttZoom, number>> = {
  day: 36,
  week: 14.4,
  month: 6.4,
};

export const GANTT_ZOOM_LABEL: Readonly<globalThis.Record<GanttZoom, string>> = {
  day: 'Day',
  week: 'Week',
  month: 'Month',
};

export const GanttDragMode = Schema.Literals(['move', 'start', 'end']);
export type GanttDragMode = typeof GanttDragMode.Type;

export const GanttTask = Schema.Struct({
  id: Schema.String,
  group: Schema.String,
  name: Schema.String,
  owner: Schema.String,
  start: Schema.Number,
  dur: Schema.Number,
  pct: Schema.Number,
  after: Schema.NullOr(Schema.String),
});
export type GanttTask = typeof GanttTask.Type;

export type GanttPerson = {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly hue: Hue;
};

export const GANTT_PEOPLE: Readonly<globalThis.Record<string, GanttPerson>> = {
  ines: { id: 'ines', name: 'Ines Varga', initials: 'IV', hue: 'sky' },
  tomas: { id: 'tomas', name: 'Tomas Reyes', initials: 'TR', hue: 'green' },
  noor: { id: 'noor', name: 'Noor Haddad', initials: 'NH', hue: 'orange' },
  kofi: { id: 'kofi', name: 'Kofi Mensah', initials: 'KM', hue: 'violet' },
  lena: { id: 'lena', name: 'Lena Brandt', initials: 'LB', hue: 'pink' },
  arjun: { id: 'arjun', name: 'Arjun Patel', initials: 'AP', hue: 'green' },
};

export const GANTT_GROUPS: ReadonlyArray<{ readonly id: string; readonly name: string }> = [
  { id: 'research', name: 'Research' },
  { id: 'build', name: 'Build' },
  { id: 'rollout', name: 'Rollout' },
];

export const INITIAL_GANTT_TASKS: ReadonlyArray<GanttTask> = [
  {
    id: 'survey',
    group: 'research',
    name: 'Patient demand survey',
    owner: 'noor',
    start: 0,
    dur: 9,
    pct: 100,
    after: null,
  },
  {
    id: 'staffing',
    group: 'research',
    name: 'Staffing model',
    owner: 'tomas',
    start: 7,
    dur: 11,
    pct: 80,
    after: 'survey',
  },
  {
    id: 'rota',
    group: 'build',
    name: 'Evening rota in the app',
    owner: 'ines',
    start: 18,
    dur: 14,
    pct: 45,
    after: 'staffing',
  },
  {
    id: 'booking',
    group: 'build',
    name: 'Late slots on booking page',
    owner: 'kofi',
    start: 21,
    dur: 14,
    pct: 30,
    after: null,
  },
  {
    id: 'reminders',
    group: 'build',
    name: 'Evening reminder texts',
    owner: 'lena',
    start: 32,
    dur: 8,
    pct: 0,
    after: 'rota',
  },
  {
    id: 'pilot',
    group: 'rollout',
    name: 'Pilot at Harbour Street',
    owner: 'arjun',
    start: 40,
    dur: 10,
    pct: 0,
    after: 'reminders',
  },
  {
    id: 'train',
    group: 'rollout',
    name: 'Train front desks',
    owner: 'noor',
    start: 44,
    dur: 10,
    pct: 0,
    after: 'booking',
  },
  {
    id: 'launch',
    group: 'rollout',
    name: 'Open in ten clinics',
    owner: 'ines',
    start: 54,
    dur: 12,
    pct: 0,
    after: 'pilot',
  },
];

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const ganttDateOf = (day: number) => new Date(GANTT_ORIGIN + Math.round(day) * 86_400_000);

const ganttShortDate = (day: number) => {
  const d = ganttDateOf(day);
  return `${MONTHS[d.getUTCMonth()]?.slice(0, 3) ?? ''} ${d.getUTCDate()}`;
};

export const ganttTaskRange = (t: { readonly start: number; readonly dur: number }) =>
  `${ganttShortDate(t.start)} to ${ganttShortDate(t.start + t.dur - 1)}`;

export const ganttRangeLabel = () =>
  `${MONTHS[ganttDateOf(0).getUTCMonth()] ?? ''} to ${MONTHS[ganttDateOf(GANTT_TOTAL_DAYS - 1).getUTCMonth()] ?? ''}`;

export const ganttClamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export type GanttTick = {
  readonly day: number;
  readonly label: string;
};

export const ganttTicksFor = (zoom: GanttZoom): ReadonlyArray<GanttTick> => {
  const out: GanttTick[] = [];
  for (let day = 0; day < GANTT_TOTAL_DAYS; day++) {
    const d = ganttDateOf(day);
    if (zoom === 'day') {
      out.push({ day, label: String(d.getUTCDate()) });
    } else if (zoom === 'week' && day % 7 === 0) {
      out.push({ day, label: ganttShortDate(day) });
    } else if (zoom === 'month' && (day === 0 || d.getUTCDate() === 1)) {
      out.push({ day, label: MONTHS[d.getUTCMonth()] ?? '' });
    }
  }
  return out;
};

export const ganttPlaced = (
  drag: { readonly id: string; readonly mode: GanttDragMode; readonly days: number } | null,
  t: GanttTask,
): { readonly start: number; readonly dur: number } => {
  if (drag === null || drag.id !== t.id) {
    return { start: t.start, dur: t.dur };
  }
  const end = t.start + t.dur;
  if (drag.mode === 'move') {
    return { start: ganttClamp(t.start + drag.days, 0, GANTT_TOTAL_DAYS - t.dur), dur: t.dur };
  }
  if (drag.mode === 'start') {
    const start = ganttClamp(t.start + drag.days, 0, end - GANTT_MIN_DAYS);
    return { start, dur: end - start };
  }
  const stop = ganttClamp(end + drag.days, t.start + GANTT_MIN_DAYS, GANTT_TOTAL_DAYS);
  return { start: t.start, dur: stop - t.start };
};

export const ganttSnapped = (p: { readonly start: number; readonly dur: number }) => {
  const start = Math.round(p.start);
  const end = Math.max(start + GANTT_MIN_DAYS, Math.round(p.start + p.dur));
  return { start, dur: end - start };
};

export const ganttSameTasks = (a: ReadonlyArray<GanttTask>, b: ReadonlyArray<GanttTask>) =>
  a.length === b.length && a.every((t, i) => t.start === b[i]?.start && t.dur === b[i]?.dur);

export const ganttWeighted = (
  tasks: ReadonlyArray<{ readonly dur: number; readonly pct: number }>,
) => {
  const total = tasks.reduce((sum, t) => sum + t.dur, 0);
  return total === 0 ? 0 : tasks.reduce((sum, t) => sum + t.dur * t.pct, 0) / total;
};
