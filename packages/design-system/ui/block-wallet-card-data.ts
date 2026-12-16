import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { IconShape } from '@repo/design-system/ui/options';
import { area, line } from 'd3-shape';
import { Schema } from 'effect';
import { Calendar, CreditCard, Download, Package, RefreshCw, Send } from 'lucide';

export type WalletRange = 'week' | 'month' | 'year';
export type WalletActionId = 'send' | 'deposit' | 'move' | 'bill';

export const RANGES: ReadonlyArray<{
  readonly id: WalletRange;
  readonly label: string;
  readonly period: string;
  readonly last: string;
  readonly change: number;
}> = [
  { id: 'week', label: 'Week', period: 'this week', last: 'last week', change: 2.1 },
  { id: 'month', label: 'Month', period: 'this month', last: 'last month', change: 6.2 },
  { id: 'year', label: 'Year', period: 'this year', last: 'last year', change: 24.8 },
];

export const RANGE_OPTIONS: ReadonlyArray<{ readonly value: WalletRange; readonly label: string }> =
  RANGES.map((r) => ({ value: r.id, label: r.label }));

export const ACTIONS: ReadonlyArray<{
  readonly id: WalletActionId;
  readonly label: string;
  readonly icon: ReadonlyArray<IconShape>;
  readonly title: string;
  readonly entry: string;
  readonly sign: 1 | -1;
}> = [
  { id: 'send', label: 'Send', icon: Send, title: 'Send money', entry: 'Transfer sent', sign: -1 },
  {
    id: 'deposit',
    label: 'Deposit',
    icon: Download,
    title: 'Deposit money',
    entry: 'Deposit',
    sign: 1,
  },
  {
    id: 'move',
    label: 'Move',
    icon: RefreshCw,
    title: 'Move to savings',
    entry: 'Move to savings',
    sign: -1,
  },
  {
    id: 'bill',
    label: 'Pay bill',
    icon: CreditCard,
    title: 'Pay a bill',
    entry: 'Bill payment',
    sign: -1,
  },
];

export const ActivityKind = Schema.Literals(['visit', 'claims', 'supply', 'transfer']);
export type ActivityKind = typeof ActivityKind.Type;

export const Activity = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  date: Schema.String,
  amount: Schema.Number,
  kind: ActivityKind,
});
export type Activity = typeof Activity.Type;

export const START_BALANCE = 18_420.55;

export const INITIAL_ACTIVITY: ReadonlyArray<Activity> = [
  { id: 1, name: 'Visit, Sam Carter', date: 'Nov 10', amount: 85, kind: 'visit' },
  { id: 2, name: 'Northway Health claims', date: 'Nov 9', amount: 1240.5, kind: 'claims' },
  { id: 3, name: 'Lindengrove Medical Supply', date: 'Nov 8', amount: -312.4, kind: 'supply' },
  { id: 4, name: 'Visit, Alex Doyle', date: 'Nov 8', amount: 120, kind: 'visit' },
  { id: 5, name: 'Visit, Jo Marsh', date: 'Nov 7', amount: 85, kind: 'visit' },
  { id: 6, name: 'Harbour Street rent', date: 'Nov 1', amount: -1850, kind: 'transfer' },
  { id: 7, name: 'Northway Health claims', date: 'Oct 30', amount: 980.25, kind: 'claims' },
];

export const usd = (n: number): string =>
  `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const signed = (n: number): string => (n < 0 ? usd(n) : `+${usd(n)}`);

const compact = (v: number): string => `$${(v / 1000).toFixed(1)}K`;

export const CHART_BLUE = BlockColors.hueColors.sky.fill;

export const KIND_TINT: Readonly<
  globalThis.Record<ActivityKind, { readonly bg: string; readonly fg: string } | null>
> = {
  visit: {
    bg: BlockColors.withAlpha(BlockColors.hueColors.sky.fill, 0.15),
    fg: BlockColors.hueColors.sky.ink,
  },
  claims: {
    bg: BlockColors.withAlpha(BlockColors.hueColors.violet.fill, 0.15),
    fg: BlockColors.hueColors.violet.ink,
  },
  supply: {
    bg: BlockColors.withAlpha(BlockColors.hueColors.pink.fill, 0.15),
    fg: BlockColors.hueColors.pink.ink,
  },
  transfer: null,
};

const KIND_ICON: Readonly<globalThis.Record<ActivityKind, ReadonlyArray<IconShape>>> = {
  visit: Calendar,
  claims: CreditCard,
  supply: Package,
  transfer: RefreshCw,
};

export const iconFor = (kind: ActivityKind): ReadonlyArray<IconShape> => KIND_ICON[kind];

const END_UTC = Date.UTC(2026, 10, 11);
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatAxisDate = (ms: number, range: WalletRange): string => {
  const d = new Date(ms);
  const mon = MONTHS[d.getUTCMonth()] ?? 'Nov';
  return range === 'year' ? `${mon} ${d.getUTCFullYear()}` : `${mon} ${d.getUTCDate()}`;
};

type BalancePoint = { readonly ms: number; readonly balance: number };

const RANGE_PARAMS: Readonly<
  globalThis.Record<
    WalletRange,
    { readonly count: number; readonly startRatio: number; readonly wobble: number }
  >
> = {
  week: { count: 7, startRatio: 0.955, wobble: 0.012 },
  month: { count: 30, startRatio: 0.825, wobble: 0.03 },
  year: { count: 12, startRatio: 0.64, wobble: 0.045 },
};

/** A smooth deterministic series that ends at `end`: the final point tracks the live balance. */
function seriesFor(range: WalletRange, end: number): ReadonlyArray<BalancePoint> {
  const { count: n, startRatio, wobble } = RANGE_PARAMS[range];
  return globalThis.Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const trend = startRatio + (1 - startRatio) * (t * t * (3 - 2 * t) * 0.6 + t * 0.4);
    const noise = Math.sin(i * 1.7) * 0.5 + Math.sin(i * 0.63 + 1) * 0.5;
    const value = i === n - 1 ? end : end * (trend + noise * wobble * (1 - t * 0.6));
    const ms = range === 'year' ? Date.UTC(2025, 11 + i, 11) : END_UTC + (i - (n - 1)) * DAY_MS;
    return { ms, balance: Math.round(value * 100) / 100 };
  });
}

export const WALLET_CHART = {
  width: 528,
  height: 165,
  top: 8,
  right: 8,
  bottom: 28,
  left: 52,
} as const;

export type WalletChartGeometry = {
  readonly areaPath: string;
  readonly linePath: string;
  readonly yTicks: ReadonlyArray<{ readonly y: number; readonly label: string }>;
  readonly xTicks: ReadonlyArray<{
    readonly x: number;
    readonly label: string;
    readonly anchor: 'start' | 'middle' | 'end';
  }>;
  readonly summary: string;
};

/** Computes the SVG paths and axis ticks for the wallet balance chart. */
export function walletChartGeometry(range: WalletRange, balance: number): WalletChartGeometry {
  const series = seriesFor(range, balance);
  const values = series.map((d) => d.balance);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const floor = Math.max(0, lo - (hi - lo) * 0.12);
  const ceil = hi === floor ? floor + 1 : hi + (hi - floor) * 0.05;
  const plotW = WALLET_CHART.width - WALLET_CHART.left - WALLET_CHART.right;
  const plotH = WALLET_CHART.height - WALLET_CHART.top - WALLET_CHART.bottom;
  const xAt = (i: number) =>
    WALLET_CHART.left + (series.length <= 1 ? 0 : (i / (series.length - 1)) * plotW);
  const yAt = (v: number) => WALLET_CHART.top + (1 - (v - floor) / (ceil - floor)) * plotH;
  const baseY = WALLET_CHART.top + plotH;

  const drawArea = area<BalancePoint>()
    .x((_, i) => xAt(i))
    .y0(baseY)
    .y1((d) => yAt(d.balance));
  const drawLine = line<BalancePoint>()
    .x((_, i) => xAt(i))
    .y((d) => yAt(d.balance));

  const tickCount = 4;
  const yTicks = globalThis.Array.from({ length: tickCount }, (_, i) => {
    const ratio = i / (tickCount - 1);
    const val = floor + (ceil - floor) * (1 - ratio);
    return { y: WALLET_CHART.top + ratio * plotH, label: compact(val) };
  });

  const midIdx = Math.floor((series.length - 1) / 2);
  const firstPoint = series[0];
  const midPoint = series[midIdx];
  const lastPoint = series.at(-1);
  const xTicks: ReadonlyArray<{
    readonly x: number;
    readonly label: string;
    readonly anchor: 'start' | 'middle' | 'end';
  }> = [
    {
      x: WALLET_CHART.left,
      label: firstPoint ? formatAxisDate(firstPoint.ms, range) : '',
      anchor: 'start',
    },
    {
      x: WALLET_CHART.left + plotW / 2,
      label: midPoint ? formatAxisDate(midPoint.ms, range) : '',
      anchor: 'middle',
    },
    {
      x: WALLET_CHART.left + plotW,
      label: lastPoint ? formatAxisDate(lastPoint.ms, range) : '',
      anchor: 'end',
    },
  ];

  const meta = RANGES.find((r) => r.id === range) ?? RANGES[1];
  const summary = `Harbour Street balance over ${meta?.period ?? 'this month'}: ${usd(lo)} to ${usd(hi)}, ending at ${usd(balance)}.`;

  return {
    areaPath: drawArea(series) ?? '',
    linePath: drawLine(series) ?? '',
    yTicks,
    xTicks,
    summary,
  };
}
