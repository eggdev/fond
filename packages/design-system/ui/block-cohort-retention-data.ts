import type { Cohort } from '@repo/design-system/ui/block-cohort-retention-options';

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** How many months the oldest cohort reaches: the width of the grid. */
export const monthsOf = (cohorts: ReadonlyArray<Cohort>) =>
  Math.max(1, ...cohorts.map((c) => c.kept.length));

/** The share of a cohort still active `month` months in, in percent. */
export function pctOf(cohorts: ReadonlyArray<Cohort>, cohort: number, month: number): number {
  const c = cohorts[cohort];
  const kept = c?.kept[month] ?? 0;
  return c === undefined || c.size === 0 ? 0 : (kept / c.size) * 100;
}

/** Every cohort that reached `month`, pooled: how many stayed of how many joined. */
export function afterMonths(cohorts: ReadonlyArray<Cohort>, month: number) {
  let kept = 0;
  let size = 0;
  for (const c of cohorts) {
    const val = c.kept[month];
    if (val !== undefined) {
      kept += val;
      size += c.size;
    }
  }
  return { kept, size, pct: size === 0 ? 0 : (kept / size) * 100 };
}

/** The retention shade of a cell, `data-scale-1` (under 40%) to `data-scale-5` (85% and up). */
export const shadeOf = (pct: number): 1 | 2 | 3 | 4 | 5 => {
  if (pct >= 85) {
    return 5;
  }
  if (pct >= 70) {
    return 4;
  }
  if (pct >= 55) {
    return 3;
  }
  return pct >= 40 ? 2 : 1;
};

export const SHADE_LABELS = ['<40%', '40%', '55%', '70%', '85%+'] as const;

/** A share as a height in the plot, held inside it when retention falls under the axis floor. */
export const curveYOf = (pct: number) => Math.min(1, Math.max(0, (100 - pct) / 80));
export const curveXOf = (month: number, months: number) => month / Math.max(1, months - 1);

/** Each cohort's curve as heights in the plot, from 0 at the top to 1 at the bottom. */
export const curveGeoOf = (cohorts: ReadonlyArray<Cohort>) =>
  cohorts.map((c, i) => c.kept.map((_, m) => curveYOf(pctOf(cohorts, i, m))));
