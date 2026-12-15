import type { UsageMeter } from '@repo/design-system/ui/block-usage-forecast-options';

export type ForecastRow = {
  readonly date: Date;
  readonly day: number;
  readonly y: number;
  readonly forecast: boolean;
  readonly low: number;
  readonly high: number;
};

export type Crossing = {
  readonly at: number;
  readonly day: number;
  readonly passed: boolean;
};

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** `2026-10-10` as a local date. */
export const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** What the view reads of a meter: its figures and the steps of its budget and axis. */
export type UsageDef = {
  readonly id: string;
  readonly tab: string;
  readonly noun: string;
  readonly unit: string;
  readonly used: number;
  readonly projected: number;
  readonly low: number;
  readonly high: number;
  readonly step: number;
  readonly top: number;
  readonly tick: number;
  readonly rate: number;
};

export const usageOf = (m: UsageMeter): UsageDef => ({
  id: m.id,
  tab: m.label,
  noun: m.noun,
  unit: m.unit,
  used: m.actual.at(-1) ?? 0,
  projected: m.projected,
  low: m.low,
  high: m.high,
  step: m.budgetStep,
  top: m.axisMax,
  tick: m.axisStep,
  rate: m.overageRate,
});

/** Cumulative usage to today, then a linear forecast to the period end with a widening range. */
export function buildRows(m: UsageMeter): ReadonlyArray<ForecastRow> {
  const start = dayOf(m.start);
  const today = m.actual.length;
  const used = m.actual.at(-1) ?? 0;
  const rows: ForecastRow[] = m.actual.map((y, i) => ({
    date: addDays(start, i),
    day: i + 1,
    y,
    forecast: false,
    low: y,
    high: y,
  }));
  const span = Math.max(1, m.days - today);
  const slope = (m.projected - used) / span;
  const half = (m.high - m.low) / 2;
  for (let day = today + 1; day <= m.days; day++) {
    const k = (day - today) / span;
    const mid = used + slope * (day - today);
    rows.push({
      date: addDays(start, day - 1),
      day,
      y: mid,
      forecast: true,
      low: mid - half * k,
      high: mid + half * k,
    });
  }
  return rows;
}

/** Where usage meets the budget: in the past, on the forecast, or not this period. */
export function crossingOf(
  rows: ReadonlyArray<ForecastRow>,
  budget: number,
  today: number,
): Crossing | null {
  const days = rows.length;
  for (let i = 0; i < today; i++) {
    const row = rows[i];
    if (row !== undefined && row.y >= budget) {
      const before = i === 0 ? 0 : (rows[i - 1]?.y ?? 0);
      const f = row.y === before ? 0 : (budget - before) / (row.y - before);
      return { at: i === 0 ? 1 : i + f, day: row.day, passed: true };
    }
  }
  const now = rows[today - 1]?.y ?? 0;
  const end = rows[days - 1]?.y ?? 0;
  if (end < budget || end === now) {
    return null;
  }
  const at = today + ((budget - now) / (end - now)) * (days - today);
  return { at, day: Math.ceil(at - 1e-9), passed: false };
}

export const costOf = (u: UsageDef, amount: number, budget: number) =>
  Math.max(0, amount - budget) * u.rate;

export type ForecastGeometry = {
  readonly pastLine: string;
  readonly pastFill: string;
  readonly futureLine: string;
  readonly bandPath: string;
  readonly xToday: number;
  readonly yBudget: number;
  readonly base: number;
  readonly mark: { readonly x: number; readonly y: number } | null;
  readonly xAtIndex: (index: number) => number;
  readonly yAtValue: (value: number) => number;
};

/** Computes SVG paths and key coordinates for any plot box size. */
export function buildForecastGeometry(
  rows: ReadonlyArray<ForecastRow>,
  top: number,
  budget: number,
  crossing: Crossing | null,
  today: number,
  width: number,
  height: number,
): ForecastGeometry {
  const last = Math.max(1, rows.length - 1);
  const xAtIndex = (index: number) => (index / last) * width;
  const xAtDay = (day: number) => ((day - 1) / last) * width;
  const yAtValue = (v: number) => (1 - v / top) * height;
  const past = rows.slice(0, today);
  const future = rows.slice(today - 1);
  const pt = (r: ForecastRow, v: number) => `${xAtDay(r.day).toFixed(2)},${yAtValue(v).toFixed(2)}`;
  const pastPts = past.map((r) => pt(r, r.y));
  const futurePts = future.map((r) => pt(r, r.y));
  const highPts = future.map((r) => pt(r, r.high));
  const lowPts = future.toReversed().map((r) => pt(r, r.low));
  const xToday = xAtDay(today);
  const base = yAtValue(0);
  const pastLine = pastPts.length > 0 ? `M ${pastPts.join(' L ')}` : '';
  const pastFill =
    pastPts.length > 0
      ? `${pastLine} L ${xToday.toFixed(2)},${base.toFixed(2)} L 0,${base.toFixed(2)} Z`
      : '';
  const futureLine = futurePts.length > 0 ? `M ${futurePts.join(' L ')}` : '';
  const bandPath =
    highPts.length > 0 && lowPts.length > 0
      ? `M ${highPts.join(' L ')} L ${lowPts.join(' L ')} Z`
      : '';
  const yBudget = yAtValue(budget);
  const mark = crossing === null ? null : { x: xAtDay(crossing.at), y: yBudget };
  return {
    pastLine,
    pastFill,
    futureLine,
    bandPath,
    xToday,
    yBudget,
    base,
    mark,
    xAtIndex,
    yAtValue,
  };
}
