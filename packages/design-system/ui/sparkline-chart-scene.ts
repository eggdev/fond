import * as UiSparklineChartOptions from '@repo/design-system/ui/sparkline-chart-options';
import type { SparklineChartOptions } from '@repo/design-system/ui/sparkline-chart-options';

const sparklineDefaultWidth = 192;
const sparklineDefaultHeight = 48;

export type SparklinePlottedPoint = {
  readonly index: number;
  readonly label: string;
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly barX: number;
  readonly barWidth: number;
  readonly barHeight: number;
  readonly hitX: number;
  readonly hitWidth: number;
};

export type SparklineScene = {
  readonly width: number;
  readonly height: number;
  readonly color: string;
  readonly linePath: string;
  readonly areaPath: string;
  readonly points: ReadonlyArray<SparklinePlottedPoint>;
  readonly endPoint: SparklinePlottedPoint | null;
  readonly latestLabel: string;
  readonly summary: string;
};

export function sparklineIndexAt(scene: SparklineScene, x: number): number {
  if (x < 0 || x > scene.width || scene.points.length === 0) {
    return -1;
  }
  const slot = scene.width / scene.points.length;
  return Math.max(0, Math.min(scene.points.length - 1, Math.floor(x / slot)));
}

export function sparklinePointSummary(point: SparklinePlottedPoint): string {
  return `${point.label}: ${point.value}`;
}

export function sparklineScene<M>(
  options: SparklineChartOptions<M>,
  measuredWidth: number,
): SparklineScene {
  const width = measuredWidth > 0 ? measuredWidth : sparklineDefaultWidth;
  const height = options.height ?? sparklineDefaultHeight;
  const padY = 4;
  const padX = options.kind === 'bar' ? 2 : 4;
  const innerWidth = Math.max(1, width - padX * 2);
  const innerHeight = Math.max(1, height - padY * 2);
  const color = options.color ?? UiSparklineChartOptions.sparklineDefaultColor;

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const pt of options.data) {
    min = Math.min(min, pt.value);
    max = Math.max(max, pt.value);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = 0;
    max = 100;
  }
  const yMin = options.kind === 'bar' ? Math.min(0, min) : min;
  const span = Math.max(1e-6, max - yMin);
  const count = Math.max(1, options.data.length);
  const slot = innerWidth / count;
  const barWidth = Math.max(2, slot * 0.65);

  const points: SparklinePlottedPoint[] = options.data.map((pt, index) => {
    const x =
      options.kind === 'bar'
        ? padX + slot * (index + 0.5)
        : padX + (count === 1 ? innerWidth / 2 : (innerWidth * index) / (count - 1));
    const y = padY + innerHeight - ((pt.value - yMin) / span) * innerHeight;
    const barHeight = Math.max(2, padY + innerHeight - y);
    return {
      index,
      label: pt.label,
      value: pt.value,
      x,
      y,
      barX: padX + slot * index + (slot - barWidth) / 2,
      barWidth,
      barHeight,
      hitX: (width / count) * index,
      hitWidth: width / count,
    };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
  const firstPt = points[0];
  const lastPt = points.at(-1) ?? null;
  const baseline = (padY + innerHeight).toFixed(1);
  const areaPath =
    firstPt && lastPt
      ? `${linePath} L${lastPt.x.toFixed(1)},${baseline} L${firstPt.x.toFixed(1)},${baseline} Z`
      : '';

  const latestLabel = options.valueLabel ?? (lastPt ? String(lastPt.value) : '');
  const summary =
    firstPt && lastPt ? `${options.title}: ${firstPt.value} to ${lastPt.value}` : options.title;

  return {
    width,
    height,
    color,
    linePath,
    areaPath,
    points,
    endPoint: lastPt,
    latestLabel,
    summary,
  };
}
