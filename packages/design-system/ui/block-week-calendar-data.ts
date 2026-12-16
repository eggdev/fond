import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

const BASE = Date.UTC(2026, 10, 9);
export const TODAY = 2;
/** The clock the "now" line shows: Wednesday, 10:40 am. */
export const NOW = 640;

const dateOf = (day: number) => new Date(BASE + day * 86_400_000);
const fmt = (day: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(dateOf(day));

export const weekdayShort = (day: number) => fmt(day, { weekday: 'short' });
export const weekdayLong = (day: number) => fmt(day, { weekday: 'long' });
export const monthDay = (day: number) => fmt(day, { month: 'short', day: 'numeric' });
export const dayNumber = (day: number) => dateOf(day).getUTCDate();
const mod = (n: number, m: number) => ((n % m) + m) % m;
const weekStart = (day: number) => day - mod(day, 7);

const clock = (minutes: number): string => {
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
};

export const hourLabel = (hour: number) =>
  `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'am' : 'pm'}`;

export const timeRange = (start: number, end: number) => `${clock(start)} to ${clock(end)}`;

export const FIRST_HOUR = 7;
const LAST_HOUR = 19;
export const GRID_START = FIRST_HOUR * 60;
export const GRID_END = LAST_HOUR * 60;
export const HOUR_PX = 56;
export const STEP = 15;
export const DEFAULT_LENGTH = 45;

export const HOURS: ReadonlyArray<number> = globalThis.Array.from(
  { length: LAST_HOUR - FIRST_HOUR },
  (_, i) => FIRST_HOUR + i,
);

export type CalendarView = 'week' | 'work' | 'day' | 'agenda';

export const VIEW_OPTIONS: ReadonlyArray<{ readonly value: CalendarView; readonly label: string }> =
  [
    { value: 'week', label: 'Week' },
    { value: 'work', label: 'Work week' },
    { value: 'day', label: 'Day' },
    { value: 'agenda', label: 'Agenda' },
  ];

export const parseCalendarView = (value: string): CalendarView => {
  if (value === 'work' || value === 'day' || value === 'agenda') {
    return value;
  }
  return 'week';
};

export const rangeDays = (view: CalendarView, anchor: number): ReadonlyArray<number> => {
  const first = weekStart(anchor);
  const count = view === 'work' ? 5 : 7;
  return view === 'day' ? [anchor] : globalThis.Array.from({ length: count }, (_, i) => first + i);
};

export const rangeLabel = (view: CalendarView, days: ReadonlyArray<number>): string => {
  const first = days[0] ?? 0;
  const last = days.at(-1) ?? first;
  return view === 'day'
    ? fmt(first, { weekday: 'short', month: 'short', day: 'numeric' })
    : `${monthDay(first)} to ${monthDay(last)}, 2026`;
};

export const CALENDARS: ReadonlyArray<{ readonly name: string; readonly hue: Hue }> = [
  { name: 'Dr. Ines Varga', hue: 'sky' },
  { name: 'Dr. Tomas Reyes', hue: 'green' },
  { name: 'Treatment room 2', hue: 'orange' },
  { name: 'Clinic admin', hue: 'violet' },
];

export const NOW_COLOR = BlockColors.hueColors.pink.fill;

export const calendarColors = (calIndex: number) => {
  const cal = CALENDARS[calIndex] ?? CALENDARS[0];
  const hue = cal ? BlockColors.hueColors[cal.hue] : BlockColors.hueColors.sky;
  return {
    solid: hue.fill,
    tint: BlockColors.withAlpha(hue.fill, 0.2),
    name: cal?.name ?? 'Clinic',
  };
};

export const Visit = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  cal: Schema.Number,
  day: Schema.Number,
  start: Schema.Number,
  end: Schema.Number,
});
export type Visit = typeof Visit.Type;

export const AllDay = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  cal: Schema.Number,
  from: Schema.Number,
  to: Schema.Number,
});
export type AllDay = typeof AllDay.Type;

export const Draft = Schema.Struct({
  day: Schema.Number,
  start: Schema.Number,
  end: Schema.Number,
  title: Schema.String,
  cal: Schema.Number,
  /** Set once the pointer is released (or the draft comes from "New event"): the form shows. */
  ready: Schema.Boolean,
});
export type Draft = typeof Draft.Type;

export const minutesAtHour = (h: number, m = 0) => h * 60 + m;

const WEEK: ReadonlyArray<readonly [number, string, number, number, number]> = [
  [0, 'Knee follow-up, R. Okafor', 0, minutesAtHour(9, 30), minutesAtHour(10, 15)],
  [0, 'New patient, J. Lindqvist', 1, minutesAtHour(10), minutesAtHour(11)],
  [0, 'Rehab session', 2, minutesAtHour(10, 30), minutesAtHour(11, 30)],
  [0, 'Rota planning', 3, minutesAtHour(13, 30), minutesAtHour(14, 30)],
  [1, 'Practice meeting', 3, minutesAtHour(9), minutesAtHour(9, 45)],
  [1, 'Shoulder review, M. Duarte', 0, minutesAtHour(10, 30), minutesAtHour(11, 15)],
  [1, 'Hydrotherapy group', 2, minutesAtHour(14, 30), minutesAtHour(16)],
  [2, 'Back pain, A. Nowak', 0, minutesAtHour(10), minutesAtHour(10, 45)],
  [2, 'Sports injury, K. Ito', 1, minutesAtHour(10, 30), minutesAtHour(11, 30)],
  [2, 'Gait assessment', 2, minutesAtHour(10, 45), minutesAtHour(12)],
  [2, 'Supplier call', 3, minutesAtHour(12, 30), minutesAtHour(13)],
  [2, 'Post-op check, L. Moreau', 1, minutesAtHour(15), minutesAtHour(15, 45)],
  [3, 'Ankle rehab, S. Brennan', 0, minutesAtHour(11, 30), minutesAtHour(12, 15)],
  [3, 'Home visit', 1, minutesAtHour(13, 30), minutesAtHour(15, 30)],
  [4, 'Weekly case review', 3, minutesAtHour(9, 30), minutesAtHour(10, 30)],
  [4, 'Hip follow-up, P. Haas', 0, minutesAtHour(11), minutesAtHour(11, 45)],
  [4, 'Pilates class', 2, minutesAtHour(17, 30), minutesAtHour(18, 30)],
];

export const INITIAL_VISITS: ReadonlyArray<Visit> = [-1, 0, 1, 2].flatMap((w) =>
  WEEK.map(([day, title, cal, start, end], i) => ({
    id: `v${w}-${i}`,
    title,
    cal,
    day: day + w * 7,
    start,
    end,
  })),
);

export const INITIAL_ALL_DAY: ReadonlyArray<AllDay> = [
  { id: 'a1', title: 'Northgate audit', cal: 3, from: 1, to: 3 },
  { id: 'a2', title: 'Dr. Reyes at the sports conference', cal: 1, from: 4, to: 6 },
];

export const snap = (minutes: number) => Math.round(minutes / STEP) * STEP;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const pct = (minutes: number) => ((minutes - GRID_START) / (GRID_END - GRID_START)) * 100;

/** Side by side columns for visits that overlap in time. */
export const lanesFor = (
  visits: ReadonlyArray<Visit>,
): Map<string, { readonly lane: number; readonly lanes: number }> => {
  const sorted = visits.toSorted((a, b) => a.start - b.start || a.end - b.end);
  const out = new Map<string, { lane: number; lanes: number }>();
  let cluster: { lane: number; lanes: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const close = () => {
    for (const member of cluster) {
      member.lanes = laneEnds.length;
    }
    cluster = [];
    laneEnds = [];
  };
  for (const v of sorted) {
    if (v.start >= clusterEnd) {
      close();
    }
    let lane = laneEnds.findIndex((end) => end <= v.start);
    if (lane < 0) {
      lane = laneEnds.length;
    }
    laneEnds[lane] = v.end;
    clusterEnd = cluster.length === 0 ? v.end : Math.max(clusterEnd, v.end);
    const entry = { lane, lanes: 1 };
    cluster.push(entry);
    out.set(v.id, entry);
  }
  close();
  return out;
};

/** Lays out multi-day all-day bars onto non-overlapping rows within `[first, last]`. */
export const allDayLayout = (allDay: ReadonlyArray<AllDay>, first: number, last: number) => {
  const rows: number[] = [];
  return allDay
    .filter((a) => a.to >= first && a.from <= last)
    .map((a) => {
      const from = Math.max(a.from, first);
      const to = Math.min(a.to, last);
      let row = rows.findIndex((end) => end < from);
      if (row < 0) {
        row = rows.length;
      }
      rows[row] = to;
      return { a, from, to, row };
    });
};
