import type { HorizonSeriesInput } from '@repo/design-system/ui/block-horizon-chart-options';

export const ROW_H = 28;
const ROW_GAP = 4;
export const ROW_PITCH = ROW_H + ROW_GAP;
/** The gap in percent that fills every band. */
const FULL_GAP = 60;

export type HorizonSeries = HorizonSeriesInput & {
  readonly average: number;
  readonly gap: ReadonlyArray<number>;
};

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** A series with its average and each day's gap from it, as a share. */
export const withGap = (s: HorizonSeriesInput): HorizonSeries => {
  let total = 0;
  for (const v of s.values) {
    total += v;
  }
  const average = s.values.length === 0 ? 0 : total / s.values.length;
  return { ...s, average, gap: s.values.map((v) => (average === 0 ? 0 : v / average - 1)) };
};

export type HorizonSortId = 'name' | 'peak' | 'latest';

export const sortedHorizonSeries = (
  list: ReadonlyArray<HorizonSeries>,
  by: string,
): ReadonlyArray<HorizonSeries> => {
  if (by === 'name') {
    return list.toSorted((a, b) => a.name.localeCompare(b.name));
  }
  if (by === 'peak') {
    return list.toSorted((a, b) => Math.max(...b.gap) - Math.max(...a.gap));
  }
  return list.toSorted((a, b) => (b.gap.at(-1) ?? 0) - (a.gap.at(-1) ?? 0));
};

/** A band's strength: the deepest band is fully opaque. */
export const bandOpacity = (i: number, count: number): number =>
  count <= 1 ? 1 : 0.35 + (0.65 * i) / (count - 1);

export const bandLabel = (i: number, count: number, pct: (n: number) => string): string => {
  const width = FULL_GAP / count;
  const lo = Math.round(i * width);
  return i === count - 1 ? `${pct(lo)}+` : `${pct(lo)}\u2013${pct(Math.round((i + 1) * width))}`;
};

/** SVG area path for one horizon band. */
export const bandPath = (
  gaps: ReadonlyArray<number>,
  sign: 1 | -1,
  i: number,
  count: number,
): string => {
  const width = FULL_GAP / count / 100;
  const pts = gaps.map((g, x) => {
    const fill = clamp((Math.max(0, g * sign) - i * width) / width, 0, 1);
    const y = Number((ROW_H - fill * ROW_H).toFixed(2));
    return `${x === 0 ? 'M' : 'L'}${x},${y}`;
  });
  return `${pts.join('')}L${gaps.length - 1},${ROW_H}L0,${ROW_H}Z`;
};

export const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
