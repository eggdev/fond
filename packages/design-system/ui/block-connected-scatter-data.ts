import type { ScatterPoint } from '@repo/design-system/ui/block-connected-scatter-options';

/** What a customer cost to win in a period. */
export const scatterCost = (p: ScatterPoint) => (p.won === 0 ? 0 : p.spend / p.won);

export const scatterInTarget = (
  p: ScatterPoint,
  target: { readonly cost: number; readonly months: number },
) => Math.round(scatterCost(p)) < target.cost && p.months <= target.months;

/** A round step near `raw`: 1, 2, 2.5 or 5 times a power of ten. */
const niceStep = (raw: number) => {
  const power = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  const unit = raw / power;
  if (unit <= 1) {
    return power;
  }
  if (unit <= 2) {
    return 2 * power;
  }
  return unit <= 5 ? 5 * power : 10 * power;
};

export type ScatterAxis = {
  readonly lo: number;
  readonly hi: number;
  readonly ticks: ReadonlyArray<number>;
};

/** An axis over the values given, with round ends and a tick per step, low to high. */
export function niceAxis(values: ReadonlyArray<number>): ScatterAxis {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = niceStep((max - min) / 4 || 1);
  const lo = Math.floor(min / step) * step;
  const hi = Math.max(lo + step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 2; t += step) {
    ticks.push(Math.round(t * 1000) / 1000);
  }
  return { lo, hi, ticks };
}

/** Where a value sits along an axis, from 0 to 100. */
export const along = (axis: ScatterAxis, value: number) =>
  ((value - axis.lo) / (axis.hi - axis.lo || 1)) * 100;
