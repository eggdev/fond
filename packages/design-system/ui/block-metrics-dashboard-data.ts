import type { DashboardMetric } from '@repo/design-system/ui/block-metrics-dashboard-options';

export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

const pctChange = (current: number, before: number): number =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;

const sumNums = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0);

export type MetricWindow = {
  readonly days: number;
  readonly dates: ReadonlyArray<Date>;
  readonly current: ReadonlyArray<number>;
  readonly before: ReadonlyArray<number>;
  readonly total: number;
  readonly totalBefore: number;
  readonly pct: number;
  /** A period before exists to compare against; without it there is no trend to show. */
  readonly comparable: boolean;
  /** The period before summed to zero: a share of it means nothing, so the tile says from 0. */
  readonly fromZero: boolean;
};

/** `2026-10-31` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const windowOf = (metric: DashboardMetric): MetricWindow => {
  const { current, before } = metric;
  const days = current.length;
  const agg = (xs: ReadonlyArray<number>) =>
    metric.agg === 'sum' ? sumNums(xs) : sumNums(xs) / Math.max(1, xs.length);
  const total = agg(current);
  const totalBefore = agg(before);
  return {
    days,
    dates: metric.dates.map(dayOf),
    current,
    before,
    total,
    totalBefore,
    pct: pctChange(total, totalBefore),
    comparable: before.length > 0,
    fromZero: before.length > 0 && totalBefore === 0,
  };
};

export const csvHref = (w: MetricWindow): string => {
  const rows = [
    'date,current,period_before',
    ...w.dates.map(
      (d, i) =>
        `${d.toISOString().slice(0, 10)},${(w.current[i] ?? 0).toFixed(1)},${(w.before[i] ?? 0).toFixed(1)}`,
    ),
  ];
  return `data:text/csv;charset=utf-8,${encodeURIComponent(rows.join('\n'))}`;
};

export const linePath = (
  series: ReadonlyArray<number>,
  lo: number,
  hi: number,
  width: number,
  height: number,
): {
  readonly stroke: string;
  readonly fill: string;
  readonly xOf: (i: number) => number;
  readonly yOf: (v: number) => number;
} => {
  const n = Math.max(1, series.length - 1);
  const span = Math.max(1e-6, hi - lo);
  const xOf = (i: number) => (i / n) * width;
  const yOf = (v: number) => height - ((v - lo) / span) * height;
  const pts = series.map(
    (v, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`,
  );
  const stroke = pts.join(' ');
  const fill = `${stroke} L${width.toFixed(2)},${height.toFixed(2)} L0,${height.toFixed(2)} Z`;
  return { stroke, fill, xOf, yOf };
};
