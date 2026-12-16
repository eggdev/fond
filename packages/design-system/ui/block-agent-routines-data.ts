/** When a routine runs: how often, at what time, and on which day of the week. */
export type Repeat = 'hourly' | 'daily' | 'weekdays' | 'weekly';

export const REPEATS: ReadonlyArray<{ readonly value: Repeat; readonly label: string }> = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Weekly' },
];

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const LONG_DAYS = [
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
  'Sundays',
] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type RoutineSchedule = {
  readonly repeat: Repeat;
  /** `HH:MM`. For an hourly routine only the minutes count. */
  readonly time: string;
  /** Index into DAYS, for a weekly routine. */
  readonly day: number;
};

export type Routine = {
  readonly id: number;
  readonly name: string;
  readonly schedule: RoutineSchedule;
  readonly on: boolean;
  readonly reads: ReadonlyArray<string>;
  readonly posts: string;
  readonly dest: string;
  readonly steps: ReadonlyArray<string>;
  /** `Tue 10 Nov, 07:00`, or an empty string when it never ran. */
  readonly last: string;
  /** One character per recent run: g good, y slow, r failed. */
  readonly history: string;
  /** 0 when idle, else the step it is on (1 to 4). */
  readonly step: number;
};

/** The sample moment every next run is counted from: Tue 10 Nov 2026, 07:42. */
const NOW = Date.UTC(2026, 10, 10, 7, 42);
const MIN = 60_000;
const DAY_MS = 24 * 60 * MIN;
export const STEP_COUNT = 4;

const pad = (n: number) => String(n).padStart(2, '0');
const dowOf = (ms: number) => (new Date(ms).getUTCDay() + 6) % 7;

const dateLabel = (ms: number) => {
  const d = new Date(ms);
  return `${DAYS[dowOf(ms)]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

const clockLabel = (ms: number) =>
  `${pad(new Date(ms).getUTCHours())}:${pad(new Date(ms).getUTCMinutes())}`;

/** Hours and minutes of an `HH:MM` string, each held inside its range. */
export const parseTime = (time: string): readonly [number, number] => {
  const [h, m] = time.split(':');
  const hh = Number(h);
  const mm = Number(m);
  return [
    Number.isFinite(hh) ? Math.min(23, Math.max(0, hh)) : 0,
    Number.isFinite(mm) ? Math.min(59, Math.max(0, mm)) : 0,
  ];
};

/** The first run after "now", as a timestamp. */
const nextRun = (s: RoutineSchedule): number => {
  const [hh, mm] = parseTime(s.time);
  if (s.repeat === 'hourly') {
    const start = Math.floor(NOW / (60 * MIN)) * 60 * MIN;
    const candidate = start + mm * MIN;
    return candidate > NOW ? candidate : candidate + 60 * MIN;
  }
  const midnight = Math.floor(NOW / DAY_MS) * DAY_MS;
  for (let d = 0; d < 9; d += 1) {
    const at = midnight + d * DAY_MS + (hh * 60 + mm) * MIN;
    const dow = dowOf(at);
    const skipped =
      at <= NOW || (s.repeat === 'weekdays' && dow > 4) || (s.repeat === 'weekly' && dow !== s.day);
    if (!skipped) {
      return at;
    }
  }
  return NOW;
};

/** `2 d 3 h`, `5 h 18 min` or `18 min`: how long until a moment. */
const inText = (ms: number) => {
  const minutes = Math.max(0, Math.round((ms - NOW) / MIN));
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (d > 0) {
    return `${d} d ${h} h`;
  }
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

const scheduleText = (s: RoutineSchedule) => {
  const [hh, mm] = parseTime(s.time);
  const t = `${pad(hh)}:${pad(mm)}`;
  if (s.repeat === 'hourly') {
    return `Every hour at :${pad(mm)}`;
  }
  if (s.repeat === 'daily') {
    return `Every day at ${t}`;
  }
  return s.repeat === 'weekdays' ? `Weekdays at ${t}` : `${LONG_DAYS[s.day]} at ${t}`;
};

export const lastRunLabel = () => `${dateLabel(NOW)}, ${clockLabel(NOW)}`;

export const ROUTINES: ReadonlyArray<Routine> = [
  {
    id: 1,
    name: 'Morning no-show sweep',
    schedule: { repeat: 'weekdays', time: '07:00', day: 4 },
    on: true,
    reads: ['diary', 'inbox'],
    posts: 'chat',
    dest: 'Team chat, front desk channel',
    steps: [
      "Reading today's diary",
      'Reading the front desk inbox',
      'Checking the waiting list',
      'Posting to team chat',
    ],
    last: 'Tue 10 Nov, 07:00',
    history: 'ggggggggyggg',
    step: 0,
  },
  {
    id: 2,
    name: 'Weekly rota check',
    schedule: { repeat: 'weekly', time: '16:00', day: 4 },
    on: true,
    reads: ['rota', 'diary'],
    posts: 'inbox',
    dest: 'Front desk inbox, practice manager',
    steps: [
      'Reading the staff rota',
      "Reading next week's diary",
      'Finding gaps',
      'Writing to the practice manager',
    ],
    last: 'Fri 6 Nov, 16:00',
    history: 'gggrgggg',
    step: 0,
  },
  {
    id: 3,
    name: 'Unpaid invoice nudge',
    schedule: { repeat: 'daily', time: '18:00', day: 4 },
    on: true,
    reads: ['ledger', 'records'],
    posts: 'inbox',
    dest: 'Front desk inbox, patients by email',
    steps: [
      'Reading the ledger',
      'Matching patients',
      'Writing the reminders',
      'Sending the emails',
    ],
    last: 'Mon 9 Nov, 18:00',
    history: 'ggyggggygggg',
    step: 0,
  },
  {
    id: 4,
    name: 'Room clash watch',
    schedule: { repeat: 'hourly', time: '00:15', day: 4 },
    on: false,
    reads: ['diary'],
    posts: 'chat',
    dest: 'Team chat, clinic leads',
    steps: ['Reading the diary', 'Comparing rooms', 'Listing clashes', 'Posting to team chat'],
    last: 'Mon 9 Nov, 07:15',
    history: 'gggggrgggggg',
    step: 0,
  },
];

/** A routine that was just added: off, on weekdays at 09:00, never run. */
export const newRoutine = (id: number): Routine => ({
  id,
  name: 'New routine',
  schedule: { repeat: 'weekdays', time: '09:00', day: 4 },
  on: false,
  reads: ['diary'],
  posts: 'chat',
  dest: 'Team chat, front desk channel',
  steps: ['Reading the diary', 'Checking the rota', 'Writing the summary', 'Posting to team chat'],
  last: '',
  history: '',
  step: 0,
});

/** The bar of one run in the history strip: good, slow or failed. */
export const BAR_COLORS: Readonly<globalThis.Record<string, string>> = {
  g: '#7bf1a8e6',
  y: '#ffd230',
  r: '#ffb86a',
};

/** The run history as a screen reader says it: `Last 12 runs: 11 good`. */
export const historyLabel = (history: string) =>
  `Last ${history.length} runs: ${history.split('').filter((c) => c === 'g').length} good`;

export const nextRunText = (r: Routine) => {
  const next = nextRun(r.schedule);
  return `Next run ${dateLabel(next)}, ${clockLabel(next)}${r.on ? '.' : ', once the switch is on.'}`;
};

/** The line under a routine's name: its schedule and when it next runs, or its step while it runs. */
export const idleText = (r: Routine) =>
  `${scheduleText(r.schedule)}, ${r.on ? `next run in ${inText(nextRun(r.schedule))}` : 'paused'}`;

/** An hourly routine keeps only its minute: `00:MM`, with the minute held between 0 and 59. */
export const minuteTime = (value: string) =>
  `00:${pad(Math.min(59, Math.max(0, Number(value) || 0)))}`;
