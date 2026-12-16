/** One sample in a `SparklineChart`. */
export type SparklinePoint = {
  readonly label: string;
  readonly value: number;
};

/** Visual style of a `SparklineChart`. */
export type SparklineKind = 'line' | 'area' | 'bar';

/** Public options for both web and native `SparklineChart`. */
export type SparklineChartOptions<M = never> = {
  /** Accessible title for the sparkline. */
  readonly title: string;
  readonly kind: SparklineKind;
  readonly data: ReadonlyArray<SparklinePoint>;
  /** Height in px/pt. Defaults to 48. */
  readonly height?: number;
  /** Stroke and fill accent color. Defaults to `#5e6ad2`. */
  readonly color?: string;
  /** Render a highlighted dot at the final data point. */
  readonly endDot?: boolean;
  /** Fade line opacity smoothly at left and right edges. */
  readonly edgeFade?: boolean;
  /** Area fill treatment: vertical gradient (default) or flat solid opacity. */
  readonly fillStyle?: 'gradient' | 'solid';
  /** Opacity used for solid area fill. Defaults to 0.15. */
  readonly fillOpacity?: number;
  /** Optional inline readout displayed next to the title using tabular numbers. */
  readonly valueLabel?: string;
  /** Externally controlled hovered index (for syncing sibling sparklines). */
  readonly hoveredIndex?: number | null;
  /** Emitted when the user hovers, taps, or keyboard-steps to a point. */
  readonly onHoverChange?: (index: number | null) => M;
};

export const sparklineDefaultColor = '#5e6ad2';

export type SparklineDemoKey = 'base' | 'shuffle';

function makeSparklineSeries(phase: number, base: number): ReadonlyArray<SparklinePoint> {
  return globalThis.Array.from({ length: 24 }, (_, i) => ({
    label: `Day ${i + 1}`,
    value: Math.round(base + Math.sin(i * 0.7 + phase) * 30 + Math.cos(i * 0.3) * 12 + i * 2),
  }));
}

export const sparklineDemoDatasets: Readonly<
  globalThis.Record<SparklineDemoKey, ReadonlyArray<SparklinePoint>>
> = {
  base: makeSparklineSeries(0, 100),
  shuffle: makeSparklineSeries(2, 120),
};
