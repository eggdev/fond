import type { RevenueMonth } from '@repo/design-system/ui/block-revenue-explorer-options';

/** The shortest window, in months. */
export const MIN_LEN = 3;

/** A round axis step near `raw`: 1, 2 or 5 times a power of ten. */
export const niceStep = (raw: number) => {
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

export type SeriesId = 'new' | 'upgrades' | 'lost';
export const SERIES_IDS: ReadonlyArray<SeriesId> = ['new', 'upgrades', 'lost'];

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const pctChange = (now: number, prior: number) =>
  prior === 0 ? 0 : ((now - prior) / Math.abs(prior)) * 100;

const sumOf = (xs: ReadonlyArray<number>, from: number, to: number) => {
  let total = 0;
  for (let i = from; i <= to; i++) {
    total += xs[i] ?? 0;
  }
  return total;
};

export type WindowStats = {
  readonly len: number;
  readonly start: number;
  readonly end: number;
  readonly sumAdded: number;
  readonly sumUpgrades: number;
  readonly sumLost: number;
  readonly perMonth: number;
  readonly churn: number;
  readonly prior: { readonly perMonth: number; readonly churn: number } | null;
};

/**
 * The caller's months as the block reads them: each flow, the recurring
 * revenue before each month, and the figures of any window of months.
 */
export function revenueOf(startingMrr: number, months: ReadonlyArray<RevenueMonth>) {
  const added = months.map((m) => m.added);
  const upgrades = months.map((m) => m.upgrades);
  const lost = months.map((m) => m.lost);
  const mrr: number[] = [startingMrr];
  for (const [i, m] of months.entries()) {
    mrr.push((mrr[i] ?? 0) + m.added + m.upgrades - m.lost);
  }
  const churnOf = (from: number, to: number) => {
    let total = 0;
    for (let i = from; i <= to; i++) {
      total += ((lost[i] ?? 0) / (mrr[i] || 1)) * 100;
    }
    return total / Math.max(1, to - from + 1);
  };
  const windowStats = (s: number, e: number): WindowStats => {
    const len = e - s + 1;
    const ps = Math.max(0, s - len);
    const mStart = mrr[s] ?? 0;
    const mEnd = mrr[e + 1] ?? 0;
    const mPs = mrr[ps] ?? 0;
    return {
      len,
      start: mStart,
      end: mEnd,
      sumAdded: sumOf(added, s, e),
      sumUpgrades: sumOf(upgrades, s, e),
      sumLost: sumOf(lost, s, e),
      perMonth: (mEnd - mStart) / len,
      churn: churnOf(s, e),
      prior: s === 0 ? null : { perMonth: (mStart - mPs) / (s - ps), churn: churnOf(ps, s - 1) },
    };
  };
  const netOf = (i: number) => (added[i] ?? 0) + (upgrades[i] ?? 0) - (lost[i] ?? 0);
  /** The whole history as a strip in a 0–100 box, for the range brush. */
  const strip = () => {
    const after = mrr.slice(1);
    const lo = Math.min(...after);
    const hi = Math.max(...after);
    const n = Math.max(1, after.length - 1);
    const pts = after.map(
      (v, i) => [(i / n) * 100, 92 - ((v - lo) / (hi - lo || 1)) * 70] as const,
    );
    const stripLine =
      pts.length === 0 ? '' : `M ${pts.map(([px, py]) => `${px} ${py}`).join(' L ')}`;
    return { stripLine, stripFill: stripLine === '' ? '' : `${stripLine} L 100 100 L 0 100 Z` };
  };
  return { count: months.length, added, upgrades, lost, mrr, windowStats, netOf, strip };
}

export type FlowRow = {
  readonly date: Date;
  readonly index: number;
  readonly added: number;
  readonly upgrades: number;
  readonly lost: number;
  readonly net: number;
  readonly prevNet: number | null;
  readonly prevDate: Date | null;
};

export type ExplorerGeometry = {
  readonly xAt: (i: number) => number;
  readonly yAt: (v: number) => number;
  readonly newFill: string;
  readonly newEdge: string;
  readonly upgradesFill: string;
  readonly upgradesEdge: string;
  readonly lostFill: string;
  readonly lostEdge: string;
  readonly netLine: string;
  readonly prevLine: string | null;
};

const linePath = (pts: ReadonlyArray<readonly [number, number]>) =>
  pts.length === 0 ? '' : `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')}`;

const areaPath = (
  top: ReadonlyArray<readonly [number, number]>,
  bottom: ReadonlyArray<readonly [number, number]>,
) => {
  if (top.length === 0) {
    return '';
  }
  const fwd = top.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ');
  const bwd = [...bottom]
    .toReversed()
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' L ');
  return `M ${fwd} L ${bwd} Z`;
};

export function buildExplorerGeometry(
  rows: ReadonlyArray<FlowRow>,
  showNew: boolean,
  showUpgrades: boolean,
  bottom: number,
  top: number,
  width: number,
  height: number,
): ExplorerGeometry {
  const n = Math.max(1, rows.length - 1);
  const xAt = (i: number) => (i / n) * width;
  const span = Math.max(1, top - bottom);
  const yAt = (v: number) => height - ((v - bottom) / span) * height;

  const zeroPts = rows.map((_, i) => [xAt(i), yAt(0)] as const);
  const newTopPts = rows.map((r, i) => [xAt(i), yAt(r.added)] as const);
  const upBasePts = rows.map((r, i) => [xAt(i), yAt(showNew ? r.added : 0)] as const);
  const upTopPts = rows.map((r, i) => [xAt(i), yAt((showNew ? r.added : 0) + r.upgrades)] as const);
  const lostTopPts = rows.map((r, i) => [xAt(i), yAt(-r.lost)] as const);
  const netPts = rows.map((r, i) => [xAt(i), yAt(r.net)] as const);

  const prevSegments: string[] = [];
  let run: (readonly [number, number])[] = [];
  for (const [i, r] of rows.entries()) {
    if (r.prevNet !== null) {
      run.push([xAt(i), yAt(r.prevNet)]);
    } else if (run.length > 1) {
      prevSegments.push(linePath(run));
      run = [];
    } else {
      run = [];
    }
  }
  if (run.length > 1) {
    prevSegments.push(linePath(run));
  }

  return {
    xAt,
    yAt,
    newFill: areaPath(newTopPts, zeroPts),
    newEdge: linePath(newTopPts),
    upgradesFill: showUpgrades ? areaPath(upTopPts, upBasePts) : '',
    upgradesEdge: showUpgrades ? linePath(upTopPts) : '',
    lostFill: areaPath(lostTopPts, zeroPts),
    lostEdge: linePath(lostTopPts),
    netLine: linePath(netPts),
    prevLine: prevSegments.length > 0 ? prevSegments.join(' ') : null,
  };
}
