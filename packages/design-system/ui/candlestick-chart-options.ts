/** One OHLC price period for `CandlestickChart`. */
export type OHLCDataPoint = {
  readonly date: Date | string | number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
};

/** Legend row shown alongside the candlestick chart. */
export type CandlestickLegendItem = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};

/** Public options for both web and native `CandlestickChart`. */
export type CandlestickChartOptions = {
  /** Accessible title describing the price series. */
  readonly title: string;
  readonly data: ReadonlyArray<OHLCDataPoint>;
  /** Color for bullish candles (`close >= open`). Defaults to `#34d399`. */
  readonly positiveColor?: string;
  /** Color for bearish candles (`close < open`). Defaults to `#f87171`. */
  readonly negativeColor?: string;
  /** Changing this value replays the entrance transition. */
  readonly revealSignature?: string;
  /** Highlighted direction from an external legend: 0 = up, 1 = down. */
  readonly legendHoveredIndex?: number | null;
};

export const candlestickDefaultPositive = '#34d399';
export const candlestickDefaultNegative = '#f87171';

const roundPrice = (n: number) => Math.round(n * 100) / 100;

function makeCandlestickSeries(phase: number): ReadonlyArray<OHLCDataPoint> {
  let price = 100;
  return globalThis.Array.from({ length: 24 }, (_, i) => {
    const open = price;
    const close = open + Math.sin(i * 1.3 + phase) * 6 + Math.cos(i * 0.7) * 3;
    const high = Math.max(open, close) + 2 + Math.abs(Math.sin(i * 2.1 + phase)) * 3;
    const low = Math.min(open, close) - 2 - Math.abs(Math.cos(i * 1.7 + phase)) * 3;
    price = close;
    return {
      date: new Date(2025, 0, 1 + i),
      open: roundPrice(open),
      high: roundPrice(high),
      low: roundPrice(low),
      close: roundPrice(close),
    };
  });
}

export type CandlestickDemoKey = 'base' | 'shuffle';

export const candlestickDemoDatasets: Readonly<
  globalThis.Record<CandlestickDemoKey, ReadonlyArray<OHLCDataPoint>>
> = {
  base: makeCandlestickSeries(0),
  shuffle: makeCandlestickSeries(2.4),
};

export const candlestickDemoLegend: ReadonlyArray<CandlestickLegendItem> = [
  { label: 'Up', value: 14, color: candlestickDefaultPositive },
  { label: 'Down', value: 10, color: candlestickDefaultNegative },
];
