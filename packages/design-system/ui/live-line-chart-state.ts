import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import * as UiLiveLineChartOptions from '@repo/design-system/ui/live-line-chart-options';
import type {
  LiveLineChartOptions,
  LiveLinePoint,
} from '@repo/design-system/ui/live-line-chart-options';

export const liveLineMargin = { top: 16, right: 24, bottom: 28, left: 44 } as const;
export const liveLineDefaultWidth = 560;
export const liveLineDefaultHeight = 240;

export type LiveLinePlottedPoint = {
  readonly index: number;
  readonly time: number;
  readonly timeLabel: string;
  readonly value: number;
  readonly valueLabel: string;
  readonly x: number;
  readonly y: number;
};

export type LiveLineTick = {
  readonly position: number;
  readonly label: string;
};

export type LiveLineScene = {
  readonly width: number;
  readonly height: number;
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly color: string;
  readonly linePath: string;
  readonly areaPath: string;
  readonly points: ReadonlyArray<LiveLinePlottedPoint>;
  readonly head: LiveLinePlottedPoint | null;
  readonly latestLabel: string;
  readonly xTicks: ReadonlyArray<LiveLineTick>;
  readonly yTicks: ReadonlyArray<LiveLineTick>;
  readonly statusLabel: string;
};

/** Deterministic UTC `MM:SS` formatter so web and Hermes always render identical ticks. */
export function formatLiveTime(unixSeconds: number): string {
  const total = Math.max(0, Math.floor(unixSeconds));
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function liveLineIndexAt(scene: LiveLineScene, plotX: number): number {
  if (plotX < 0 || plotX > scene.innerWidth || scene.points.length === 0) {
    return -1;
  }
  let bestIndex = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const pt of scene.points) {
    const dist = Math.abs(pt.x - plotX);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = pt.index;
    }
  }
  return bestIndex;
}

export function liveLineSummary(point: LiveLinePlottedPoint): string {
  return `${point.timeLabel}: ${point.valueLabel}`;
}

export function liveLineScene(
  options: LiveLineChartOptions,
  measuredWidth: number,
  measuredHeight: number,
): LiveLineScene {
  const width = measuredWidth > 0 ? measuredWidth : liveLineDefaultWidth;
  const height = measuredHeight > 0 ? measuredHeight : liveLineDefaultHeight;
  const innerWidth = Math.max(1, width - liveLineMargin.left - liveLineMargin.right);
  const innerHeight = Math.max(1, height - liveLineMargin.top - liveLineMargin.bottom);
  const color = options.color ?? UiLiveLineChartOptions.liveLineDefaultColor;
  const windowSeconds = Math.max(5, options.windowSeconds ?? 30);
  const formatValue = options.formatValue ?? ((v: number) => v.toFixed(1));
  const formatAxisValue = options.formatAxisValue ?? ((v: number) => v.toFixed(0));

  const sorted: ReadonlyArray<LiveLinePoint> = options.data.toSorted((a, b) => a.time - b.time);
  const endTime = sorted.at(-1)?.time ?? 0;
  const startTime = endTime - windowSeconds;
  const visible = sorted.filter((pt) => pt.time >= startTime && pt.time <= endTime);
  const active = visible.length > 0 ? visible : sorted.slice(-2);

  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  for (const pt of active) {
    minVal = Math.min(minVal, pt.value);
    maxVal = Math.max(maxVal, pt.value);
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 80;
    maxVal = 120;
  }
  const pad = Math.max(2, (maxVal - minVal) * 0.12);
  const [yMin, yMax] = Scales.niceDomain([minVal - pad, maxVal + pad], 4);
  const ySpan = Math.max(1e-6, yMax - yMin);
  const xSpan = Math.max(1, windowSeconds);
  const xOf = (t: number) =>
    Math.max(0, Math.min(innerWidth, ((t - startTime) / xSpan) * innerWidth));
  const yOf = (v: number) => innerHeight - ((v - yMin) / ySpan) * innerHeight;

  const points: LiveLinePlottedPoint[] = active.map((pt, index) => ({
    index,
    time: pt.time,
    timeLabel: formatLiveTime(pt.time),
    value: pt.value,
    valueLabel: formatValue(pt.value),
    x: xOf(pt.time),
    y: yOf(pt.value),
  }));

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
  const firstPt = points[0];
  const lastPt = points.at(-1) ?? null;
  const areaPath =
    firstPt && lastPt
      ? `${linePath} L${lastPt.x.toFixed(1)},${innerHeight.toFixed(1)} L${firstPt.x.toFixed(1)},${innerHeight.toFixed(1)} Z`
      : '';

  const yTicks = Scales.linearTicks([yMin, yMax], 4).map((v) => ({
    position: yOf(v),
    label: formatAxisValue(v),
  }));

  const xTickCount = 4;
  const xTicks: LiveLineTick[] = globalThis.Array.from({ length: xTickCount + 1 }, (_, i) => {
    const t = startTime + (xSpan * i) / xTickCount;
    return { position: xOf(t), label: formatLiveTime(t) };
  });

  const statusLabel = options.paused ? 'Paused' : 'Live';
  const latestLabel = formatValue(options.value);

  return {
    width,
    height,
    innerWidth,
    innerHeight,
    color,
    linePath,
    areaPath,
    points,
    head: lastPt,
    latestLabel,
    xTicks,
    yTicks,
    statusLabel,
  };
}
