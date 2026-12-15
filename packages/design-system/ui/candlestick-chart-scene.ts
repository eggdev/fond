import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import * as UiCandlestickChartOptions from '@repo/design-system/ui/candlestick-chart-options';
import type { CandlestickChartOptions } from '@repo/design-system/ui/candlestick-chart-options';

export const candlestickMargin = { top: 20, right: 20, bottom: 32, left: 48 } as const;
const candlestickDefaultWidth = 560;
const candlestickDefaultHeight = 280;

export type CandlestickItem = {
  readonly index: number;
  readonly dateLabel: string;
  readonly fullDate: string;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly change: number;
  readonly changePct: number;
  readonly isUp: boolean;
  readonly color: string;
  readonly cx: number;
  readonly wickTop: number;
  readonly wickBottom: number;
  readonly bodyTop: number;
  readonly bodyHeight: number;
  readonly bodyX: number;
  readonly bodyWidth: number;
  readonly hitX: number;
  readonly hitWidth: number;
};

type CandlestickTick = {
  readonly position: number;
  readonly label: string;
};

export type CandlestickScene = {
  readonly width: number;
  readonly height: number;
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly candles: ReadonlyArray<CandlestickItem>;
  readonly xTicks: ReadonlyArray<CandlestickTick>;
  readonly yTicks: ReadonlyArray<CandlestickTick>;
  readonly rangeLabel: string;
};

export function formatPrice(value: number): string {
  return value.toFixed(2);
}

export function formatSignedPct(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function candlestickOpacity(
  candle: CandlestickItem,
  hoveredIndex: number,
  legendHoveredIndex: number | null,
): number {
  if (legendHoveredIndex !== null) {
    const matchesLegend =
      (legendHoveredIndex === 0 && candle.isUp) || (legendHoveredIndex === 1 && !candle.isUp);
    return matchesLegend ? 1 : 0.28;
  }
  if (hoveredIndex >= 0 && hoveredIndex !== candle.index) {
    return 0.45;
  }
  return 1;
}

export function candlestickSummary(candle: CandlestickItem): string {
  return `${candle.fullDate}: O ${formatPrice(candle.open)}, H ${formatPrice(candle.high)}, L ${formatPrice(candle.low)}, C ${formatPrice(candle.close)} (${formatSignedPct(candle.changePct)})`;
}

export function candlestickIndexAt(scene: CandlestickScene, plotX: number): number {
  if (plotX < 0 || plotX > scene.innerWidth || scene.candles.length === 0) {
    return -1;
  }
  const slot = scene.innerWidth / scene.candles.length;
  const index = Math.floor(plotX / slot);
  return Math.max(0, Math.min(scene.candles.length - 1, index));
}

export function candlestickScene(
  options: CandlestickChartOptions,
  measuredWidth: number,
  measuredHeight: number,
): CandlestickScene {
  const width = measuredWidth > 0 ? measuredWidth : candlestickDefaultWidth;
  const height = measuredHeight > 0 ? measuredHeight : candlestickDefaultHeight;
  const innerWidth = Math.max(1, width - candlestickMargin.left - candlestickMargin.right);
  const innerHeight = Math.max(1, height - candlestickMargin.top - candlestickMargin.bottom);
  const positiveColor =
    options.positiveColor ?? UiCandlestickChartOptions.candlestickDefaultPositive;
  const negativeColor =
    options.negativeColor ?? UiCandlestickChartOptions.candlestickDefaultNegative;

  const sorted = options.data
    .map((point) => ({ point, time: Scales.dateValue(point.date)?.getTime() ?? 0 }))
    .toSorted((a, b) => a.time - b.time);

  let minLow = Number.POSITIVE_INFINITY;
  let maxHigh = Number.NEGATIVE_INFINITY;
  for (const { point } of sorted) {
    minLow = Math.min(minLow, point.low, point.open, point.close);
    maxHigh = Math.max(maxHigh, point.high, point.open, point.close);
  }
  if (!Number.isFinite(minLow) || !Number.isFinite(maxHigh)) {
    minLow = 90;
    maxHigh = 110;
  }
  const span = Math.max(1, maxHigh - minLow);
  const [yMin, yMax] = Scales.niceDomain([minLow - span * 0.06, maxHigh + span * 0.06], 5);
  const ySpan = Math.max(1e-6, yMax - yMin);
  const yOf = (v: number) => innerHeight - ((v - yMin) / ySpan) * innerHeight;

  const count = Math.max(1, sorted.length);
  const slot = innerWidth / count;
  const bodyWidth = Math.max(4, Math.min(18, slot * 0.62));

  const candles: CandlestickItem[] = sorted.map(({ point, time }, index) => {
    const d = new Date(time);
    const isUp = point.close >= point.open;
    const cx = slot * (index + 0.5);
    const yOpen = yOf(point.open);
    const yClose = yOf(point.close);
    const bodyTop = Math.min(yOpen, yClose);
    const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));
    const change = point.close - point.open;
    const changePct = point.open === 0 ? 0 : (change / point.open) * 100;
    return {
      index,
      dateLabel: Format.shortDate(d),
      fullDate: Format.weekdayDate(d),
      open: point.open,
      high: point.high,
      low: point.low,
      close: point.close,
      change,
      changePct,
      isUp,
      color: isUp ? positiveColor : negativeColor,
      cx,
      wickTop: yOf(point.high),
      wickBottom: yOf(point.low),
      bodyTop,
      bodyHeight,
      bodyX: cx - bodyWidth / 2,
      bodyWidth,
      hitX: slot * index,
      hitWidth: slot,
    };
  });

  const yTicks = Scales.linearTicks([yMin, yMax], 5).map((value) => ({
    position: yOf(value),
    label: Format.axisValue(Math.round(value * 10) / 10),
  }));

  const step = Math.max(1, Math.floor(candles.length / 4));
  const xTicks: CandlestickTick[] = [];
  for (let i = 0; i < candles.length; i += step) {
    const item = candles[i];
    if (item) {
      xTicks.push({ position: item.cx, label: item.dateLabel });
    }
  }
  const last = candles.at(-1);
  if (last && xTicks.at(-1)?.label !== last.dateLabel) {
    xTicks.push({ position: last.cx, label: last.dateLabel });
  }

  const firstLabel = candles[0]?.dateLabel ?? '';
  const lastLabel = last?.dateLabel ?? '';
  const rangeLabel = firstLabel && lastLabel ? `${firstLabel} to ${lastLabel}` : options.title;

  return { width, height, innerWidth, innerHeight, candles, xTicks, yTicks, rangeLabel };
}
