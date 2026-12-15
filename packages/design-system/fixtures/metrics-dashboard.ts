import type {
  DashboardMetric,
  DashboardSplit,
} from '@repo/design-system/ui/block-metrics-dashboard-options';

/** Sample clinic figures for BlockMetricsDashboard, for the gallery, the tests and the journeys. */
export const dashboardRanges = [
  { value: '7', label: '7 days', days: 7 },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: '90 days', days: 90 },
] as const;

type Sample = Omit<DashboardMetric, 'dates' | 'current' | 'before'> & {
  readonly noun: string;
  readonly days: ReadonlyArray<number>;
};

const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const DASHBOARD_TODAY = new Date(2026, 9, 31);

const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const CLINIC_WEEK = [0.92, 1.01, 1.05, 1.07, 1.03, 0.98, 0.93] as const;

const dailySeries = (o: {
  readonly seed: number;
  readonly length: number;
  readonly end: Date;
  readonly base: number;
  readonly trend: number;
  readonly noise: number;
}): ReadonlyArray<number> => {
  const rand = rng(o.seed);
  const out: number[] = [];
  for (let i = 0; i < o.length; i++) {
    const day = addDays(o.end, i - (o.length - 1));
    const growth = 1 + o.trend * (i / Math.max(1, o.length - 1));
    const wobble = 1 + (rand() + rand() - 1) * o.noise;
    out.push(o.base * growth * (CLINIC_WEEK[day.getDay()] ?? 1) * wobble);
  }
  return out;
};

const fitWindows = (
  series: ReadonlyArray<number>,
  window: number,
  totals: { readonly current: number; readonly before: number },
): ReadonlyArray<number> => {
  const n = series.length;
  const sliceSum = (from: number, to: number) => series.slice(from, to).reduce((a, b) => a + b, 0);
  const a = totals.current / sliceSum(n - window, n);
  const b = totals.before / sliceSum(n - 2 * window, n - window);
  return series.map((v, i) => (i >= n - window ? v * a : v * b));
};

const HISTORY = 180;

const build = (
  seed: number,
  base: number,
  trend: number,
  noise: number,
  totals: { readonly current: number; readonly before: number },
): ReadonlyArray<number> =>
  fitWindows(
    dailySeries({ seed, length: HISTORY, end: DASHBOARD_TODAY, base, trend, noise }),
    30,
    totals,
  );

const SAMPLES: ReadonlyArray<Sample> = [
  {
    id: 'bookings',
    label: 'Bookings',
    noun: 'Bookings',
    unit: '',
    agg: 'sum',
    good: 'up',
    days: build(11, 175, 0.34, 0.1, { current: 5661, before: 5661 / 1.081 }),
  },
  {
    id: 'patients',
    label: 'New patients',
    noun: 'New patients',
    unit: '',
    agg: 'sum',
    good: 'up',
    days: build(23, 33, 0.28, 0.12, { current: 1082, before: 1082 / 1.07 }),
  },
  {
    id: 'noshows',
    label: 'No-shows',
    noun: 'No-shows',
    unit: '',
    agg: 'sum',
    good: 'down',
    days: build(37, 9.5, -0.1, 0.22, { current: 276, before: 276 / 0.928 }),
  },
  {
    id: 'wait',
    label: 'Average wait',
    noun: 'Average wait',
    unit: 'min',
    agg: 'mean',
    good: 'down',
    days: build(41, 8.6, -0.08, 0.1, { current: 8.4 * 30, before: (8.4 * 30) / 0.936 }),
  },
];

const DASHBOARD_CLINICS = [
  { name: 'Harbour Street', share: 0.3 },
  { name: 'Mill Lane', share: 0.25 },
  { name: 'Northgate', share: 0.2 },
  { name: 'Orchard Road', share: 0.15 },
  { name: 'The Quay', share: 0.1 },
] as const;

const DASHBOARD_CHANNELS = [
  { name: 'Booking page', share: 0.52 },
  { name: 'Phone', share: 0.24 },
  { name: 'Front desk', share: 0.13 },
  { name: 'Reminder link', share: 0.07 },
  { name: 'Sent by a doctor', share: 0.04 },
] as const;

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/** The four figures over the last `days` days and the days before, as a caller passes them. */
export const dashboardMetricsFor = (days: number): ReadonlyArray<DashboardMetric> =>
  SAMPLES.map(({ noun: _noun, days: series, ...metric }) => {
    const n = series.length;
    return {
      ...metric,
      dates: series.slice(n - days).map((_, i) => isoDay(addDays(DASHBOARD_TODAY, i - (days - 1)))),
      current: series.slice(n - days),
      before: series.slice(n - 2 * days, n - days),
    };
  });

/** Where the bookings of the last `days` days came from. */
export const dashboardSplitsFor = (days: number): ReadonlyArray<DashboardSplit> => {
  const bookings = SAMPLES[0]?.days.slice(-days) ?? [];
  let total = 0;
  for (const v of bookings) {
    total += v;
  }
  const split = (
    id: string,
    title: string,
    items: ReadonlyArray<{ name: string; share: number }>,
  ) => ({
    id,
    title,
    countLabel: 'Bookings',
    items: items.map((item) => ({ name: item.name, value: Math.round(total * item.share) })),
  });
  return [
    split('clinics', 'Busiest clinics', DASHBOARD_CLINICS),
    split('channels', 'How patients booked', DASHBOARD_CHANNELS),
  ];
};

/** `Oct 2 to Oct 31`: the subtitle for the last `days` days. */
export const dashboardSubtitleFor = (days: number) =>
  `${monthDay.format(addDays(DASHBOARD_TODAY, -(days - 1)))} to ${monthDay.format(DASHBOARD_TODAY)}`;
