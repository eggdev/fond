import type { SmallMultiplesSeries } from '@repo/design-system/ui/block-small-multiples-options';

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export type SortId = 'latest' | 'growth' | 'name';

/** A series with what its cell shows: the latest value, the change over the period and its range. */
export type Clinic = SmallMultiplesSeries & {
  readonly latest: number;
  readonly growth: number;
  readonly lo: number;
  readonly hi: number;
  readonly index: number;
};

export const clinicOf = (s: SmallMultiplesSeries, index: number): Clinic => {
  const first = s.values[0] ?? 0;
  const latest = s.values.at(-1) ?? 0;
  return {
    ...s,
    latest,
    growth: first === 0 ? 0 : ((latest - first) / Math.abs(first)) * 100,
    lo: Math.min(...s.values),
    hi: Math.max(...s.values),
    index,
  };
};

export function sortedClinics(clinics: ReadonlyArray<Clinic>, by: string): ReadonlyArray<Clinic> {
  return clinics.toSorted((a, b) => {
    if (by === 'growth') {
      return b.growth - a.growth;
    }
    return by === 'name' ? a.name.localeCompare(b.name) : b.latest - a.latest;
  });
}

/** The sum of every series each period, and the shared scale of all cells. */
export const totalsOf = (clinics: ReadonlyArray<Clinic>, periods: number) => {
  const totals = globalThis.Array.from({ length: periods }, (_, k) => {
    let sum = 0;
    for (const c of clinics) {
      sum += c.values[k] ?? 0;
    }
    return sum;
  });
  return {
    totals,
    min: Math.min(...totals),
    max: Math.max(...totals),
    sharedLo: Math.round(Math.min(...clinics.map((c) => c.lo)) * 0.5),
    sharedHi: Math.round(Math.max(...clinics.map((c) => c.hi)) * 1.068),
  };
};

export function cellGeometry(
  c: Clinic,
  all: ReturnType<typeof totalsOf>,
  shared: boolean,
  width: number,
  height: number,
) {
  const lo = shared ? all.sharedLo : c.lo;
  const hi = shared ? all.sharedHi : c.hi;
  const last = Math.max(1, all.totals.length - 1);
  const y = (v: number) => height - ((v - lo) / (hi - lo || 1)) * height;
  const x = (k: number) => (k / last) * width;
  const lineD = c.values
    .map((v, k) => `${k === 0 ? 'M' : 'L'} ${x(k).toFixed(3)} ${y(v).toFixed(3)}`)
    .join(' ');
  const areaD = `${lineD} L ${width} ${height} L 0 ${height} Z`;
  const totalSpan = all.max - all.min || 1;
  const totalD = all.totals
    .map(
      (t, k) =>
        `${k === 0 ? 'M' : 'L'} ${x(k).toFixed(3)} ${(height - ((t - all.min) / totalSpan) * height).toFixed(3)}`,
    )
    .join(' ');
  return { lo, hi, x, y, lineD, areaD, totalD };
}
