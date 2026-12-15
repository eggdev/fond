/** One timestamped sample for `LiveLineChart` (`time` in Unix seconds). */
export type LiveLinePoint = {
  readonly time: number;
  readonly value: number;
};

/** Supported rolling window durations (in seconds) for `LiveLineChart`. */
export const liveLineWindows = [15, 30, 60] as const;
export type LiveLineWindow = (typeof liveLineWindows)[number];

/** Public options for both web and native `LiveLineChart`. */
export type LiveLineChartOptions = {
  readonly title: string;
  readonly data: ReadonlyArray<LiveLinePoint>;
  /** Latest streamed value displayed in the live header. */
  readonly value: number;
  /** Visible trailing window in seconds. Defaults to 30. */
  readonly windowSeconds?: number;
  /** When true, marks the stream as paused and halts pulse motion. */
  readonly paused?: boolean;
  /** Line and accent color. Defaults to `#5e6ad2`. */
  readonly color?: string;
  /** Formatter for tooltip and live readout values. */
  readonly formatValue?: (value: number) => string;
  /** Formatter for Y-axis tick labels. */
  readonly formatAxisValue?: (value: number) => string;
  /** Show an animated live pulse halo on the head dot (honors reduced motion). */
  readonly showPulse?: boolean;
};

export const liveLineDefaultColor = '#5e6ad2';
/** 2025-01-01T00:00:00Z in Unix seconds. */
export const liveLineBaseSec = 1_735_689_600;

function wave(i: number): number {
  return 100 + 8 * Math.sin(i * 0.35) + 3 * Math.sin(i * 1.7);
}

/** Deterministic live stream generator matching the source gallery demo. */
export function makeLiveLineSeries(
  ticks: number,
  spikes: ReadonlyArray<number>,
): ReadonlyArray<LiveLinePoint> {
  return globalThis.Array.from({ length: ticks + 61 }, (_, k) => {
    const i = k - 60;
    const raw = wave(i) + (spikes.includes(i) ? 30 : 0);
    return { time: liveLineBaseSec + i, value: Math.round(raw * 10) / 10 };
  });
}
