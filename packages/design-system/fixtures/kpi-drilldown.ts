import { rng } from '@repo/design-system/fixtures/random';
import type { KpiMetric } from '@repo/design-system/ui/block-kpi-drilldown-options';

/** Sample clinic activity for BlockKpiDrilldown, for the gallery, the tests and the journeys. */
export const kpiRanges = [
  { value: '7', label: '7 days', days: 7 },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: '90 days', days: 90 },
] as const;

type SampleMetric = {
  readonly id: string;
  readonly label: string;
  readonly good: 'up' | 'down';
  readonly days: ReadonlyArray<number>;
};

const KPI_TODAY = new Date(2026, 9, 31);
const KPI_HISTORY = 180;
const CLINIC_WEEK = [0.92, 1.01, 1.05, 1.07, 1.03, 0.98, 0.93] as const;

const kpiAddDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function dailySeries(
  seed: number,
  base: number,
  trend: number,
  noise = 0.09,
): ReadonlyArray<number> {
  const rand = rng(seed);
  const out: number[] = [];
  for (let i = 0; i < KPI_HISTORY; i++) {
    const day = kpiAddDays(KPI_TODAY, i - (KPI_HISTORY - 1));
    const growth = 1 + trend * (i / Math.max(1, KPI_HISTORY - 1));
    const wobble = 1 + (rand() + rand() - 1) * noise;
    out.push(base * growth * (CLINIC_WEEK[day.getDay()] ?? 1) * wobble);
  }
  return out;
}

function fitWindows(
  series: ReadonlyArray<number>,
  window: number,
  current: number,
  before: number,
): ReadonlyArray<number> {
  const n = series.length;
  const partSum = (from: number, to: number) => series.slice(from, to).reduce((a, b) => a + b, 0);
  const a = current / partSum(n - window, n);
  const b = before / partSum(n - 2 * window, n - window);
  return series.map((v, i) => (i >= n - window ? v * a : v * b));
}

const KPIS: ReadonlyArray<SampleMetric> = [
  {
    id: 'bookings',
    label: 'Bookings',
    good: 'up',
    days: fitWindows(dailySeries(5, 180, 0.2), 30, 5455, 5455 / 1.058),
  },
  {
    id: 'patients',
    label: 'New patients',
    good: 'up',
    days: fitWindows(dailySeries(8, 32, 0.26), 30, 966, 966 / 1.076),
  },
  {
    id: 'cancellations',
    label: 'Cancellations',
    good: 'down',
    days: fitWindows(dailySeries(13, 20, 0.12), 30, 613, 613 / 1.03),
  },
  {
    id: 'noshows',
    label: 'No-shows',
    good: 'down',
    days: fitWindows(dailySeries(21, 9.4, -0.06), 30, 279, 279 / 0.921),
  },
];

const KPI_CLINICS = [
  { name: 'Harbour Street', share: 0.31 },
  { name: 'Mill Lane', share: 0.24 },
  { name: 'Northgate', share: 0.2 },
  { name: 'Orchard Road', share: 0.15 },
  { name: 'The Quay', share: 0.1 },
] as const;

const sum = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0);

function kpiWindowOf(k: SampleMetric, days: number) {
  const n = k.days.length;
  const current = k.days.slice(n - days);
  const before = k.days.slice(n - 2 * days, n - days);
  const total = Math.round(sum(current));
  const totalBefore = Math.round(sum(before));
  return {
    dates: current.map((_, i) => kpiAddDays(KPI_TODAY, i - (days - 1))),
    current,
    before,
    total,
    totalBefore,
  };
}

function kpiSplitByClinic(k: SampleMetric, total: number, totalBefore: number) {
  const next = rng(k.id.length * 131 + 7);
  const drift = KPI_CLINICS.map(() => 0.9 + next() * 0.22);
  const beforeShares = KPI_CLINICS.map((c, i) => c.share / (drift[i] ?? 1));
  const norm = sum(beforeShares);
  const now = KPI_CLINICS.map((c) => Math.round(c.share * total));
  now[now.length - 1] = total - sum(now.slice(0, -1));
  const was = beforeShares.map((s) => Math.round((s / norm) * totalBefore));
  was[was.length - 1] = totalBefore - sum(was.slice(0, -1));
  return KPI_CLINICS.map((c, i) => ({
    id: c.name.toLowerCase().replaceAll(' ', '-'),
    name: c.name,
    now: now[i] ?? 0,
    was: was[i] ?? 0,
  }));
}

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/** The four metrics over the last `days` days and the days before them, as a caller passes them. */
export const kpiMetricsFor = (days: number): ReadonlyArray<KpiMetric> =>
  KPIS.map((k) => {
    const w = kpiWindowOf(k, days);
    return {
      id: k.id,
      label: k.label,
      good: k.good,
      dates: w.dates.map(isoDay),
      current: w.current,
      before: w.before,
      breakdown: kpiSplitByClinic(k, w.total, w.totalBefore),
    };
  });

/** `Oct 2 to Oct 31, five clinics`: the subtitle for the last `days` days. */
export const kpiSubtitleFor = (days: number) =>
  `${monthDay.format(kpiAddDays(KPI_TODAY, -(days - 1)))} to ${monthDay.format(KPI_TODAY)}, five clinics`;
