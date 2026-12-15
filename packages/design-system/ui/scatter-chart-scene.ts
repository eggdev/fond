import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import type { ScatterProps } from '@repo/design-system/ui/scatter-chart-options';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type ScatterPointScene = {
  readonly index: number;
  readonly rowIndex: number;
  readonly seriesIndex: number;
  readonly seriesKey: string;
  readonly seriesLabel: string;
  readonly color: string;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly strokeWidth: number;
  readonly inactiveMode: 'dim' | 'blur';
  readonly value: number;
  readonly formattedValue: string;
  readonly dateLabel: string;
  readonly fullDateLabel: string;
};

type ScatterXTick = {
  readonly x: number;
  readonly label: string;
};

type ScatterYTick = {
  readonly y: number;
  readonly label: string;
};

export type ScatterScene = {
  readonly width: number;
  readonly height: number;
  readonly margin: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly points: ReadonlyArray<ScatterPointScene>;
  readonly xTicks: ReadonlyArray<ScatterXTick>;
  readonly yTicks: ReadonlyArray<ScatterYTick>;
  readonly showGrid: boolean;
};

/** Deterministic unit-interval hash in [-1, 1] for reproducible jitter across web and Hermes. */
function seededSigned(seed: number, a: number, b: number): number {
  let n = Math.trunc(seed * 374_761_393 + a * 668_265_263 + b * 2_147_483_647);
  n = Math.trunc((n ^ (n >>> 13)) * 1_274_126_177);
  const unit = ((n ^ (n >>> 16)) >>> 0) / 4_294_967_295;
  return unit * 2 - 1;
}

/** Circle SVG path safe on both web and iOS Fabric. */
export function circlePath(cx: number, cy: number, r: number): string {
  return `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

function formatX(date: Date, mode: 'shortDate' | 'month'): string {
  return mode === 'month' ? (months[date.getMonth()] ?? '') : Format.shortDate(date);
}

function collectValues(props: ScatterProps): ReadonlyArray<number> {
  const allValues: number[] = [];
  for (const row of props.data) {
    for (const s of props.series) {
      const v = row.values[s.key];
      if (typeof v === 'number' && Number.isFinite(v)) {
        allValues.push(v);
      }
    }
  }
  return allValues;
}

function buildXTicks(
  uniqueTimes: ReadonlyArray<number>,
  xLabelFormat: 'shortDate' | 'month',
  xScale: (t: number) => number,
): ReadonlyArray<ScatterXTick> {
  const tickCount = Math.min(uniqueTimes.length, xLabelFormat === 'month' ? 6 : 5);
  const ticks: ScatterXTick[] = [];
  for (let i = 0; i < tickCount; i++) {
    const idx = tickCount === 1 ? 0 : Math.round((i / (tickCount - 1)) * (uniqueTimes.length - 1));
    const t = uniqueTimes[idx];
    if (t === undefined) {
      continue;
    }
    ticks.push({ x: xScale(t), label: formatX(new Date(t), xLabelFormat) });
  }
  return ticks;
}

function buildPoints(
  props: ScatterProps,
  innerWidth: number,
  innerHeight: number,
  bandStep: number,
  xScale: (t: number) => number,
  yScale: (v: number) => number,
): ReadonlyArray<ScatterPointScene> {
  const points: ScatterPointScene[] = [];
  let pointIndex = 0;
  for (let sIdx = 0; sIdx < props.series.length; sIdx++) {
    const series = props.series[sIdx];
    if (!series) {
      continue;
    }
    for (let rIdx = 0; rIdx < props.data.length; rIdx++) {
      const row = props.data[rIdx];
      if (!row) {
        continue;
      }
      const val = row.values[series.key];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        continue;
      }
      const date = new Date(row.time);
      const jx =
        props.jitterX > 0
          ? seededSigned(props.jitterSeed, rIdx * 31 + sIdx, 1) *
            props.jitterX *
            Math.min(26, bandStep * 0.35)
          : 0;
      const jy =
        props.jitterY > 0 ? seededSigned(props.jitterSeed, rIdx * 31 + sIdx, 2) * props.jitterY : 0;
      points.push({
        index: pointIndex,
        rowIndex: rIdx,
        seriesIndex: sIdx,
        seriesKey: series.key,
        seriesLabel: series.label,
        color: series.color,
        cx: Math.max(series.radius, Math.min(innerWidth - series.radius, xScale(row.time) + jx)),
        cy: Math.max(series.radius, Math.min(innerHeight - series.radius, yScale(val) + jy)),
        r: series.radius,
        strokeWidth: series.strokeWidth,
        inactiveMode: series.inactiveMode,
        value: val,
        formattedValue: Format.groupedInteger(val),
        dateLabel: formatX(date, props.xLabelFormat),
        fullDateLabel:
          props.xLabelFormat === 'month' ? formatX(date, 'month') : Format.weekdayDate(date),
      });
      pointIndex += 1;
    }
  }
  return points;
}

/** Computes scatter plot coordinates, axes, and deterministic jitter offsets. */
export function scatterScene(
  props: ScatterProps,
  containerWidth: number,
  containerHeight: number,
): ScatterScene {
  const margin = { top: 20, right: 20, bottom: 32, left: 44 };
  const width = Math.max(300, containerWidth || 660);
  const height = Math.max(
    160,
    containerHeight || Math.round(width / Math.max(1, props.aspectRatio)),
  );
  const innerWidth = Math.max(80, width - margin.left - margin.right);
  const innerHeight = Math.max(60, height - margin.top - margin.bottom);

  const times = props.data.map((d) => d.time);
  const minTime = times.length > 0 ? Math.min(...times) : 0;
  const maxTime = times.length > 0 ? Math.max(...times) : 1;
  const timeSpan = maxTime - minTime || 1;
  const uniqueTimes = [...new Set(times)].toSorted((a, b) => a - b);
  const bandStep = uniqueTimes.length > 1 ? innerWidth / (uniqueTimes.length - 1) : innerWidth / 2;

  const [yMin, yMax] = Scales.niceDomain(Scales.timeSeriesYDomain(collectValues(props)), 5);
  const ySpan = yMax - yMin || 1;

  const xScale = (t: number) =>
    props.jitterX > 0 && uniqueTimes.length > 1
      ? ((t - minTime) / timeSpan) * (innerWidth - 28) + 14
      : ((t - minTime) / timeSpan) * innerWidth;
  const yScale = (v: number) => innerHeight - ((v - yMin) / ySpan) * innerHeight;

  return {
    width,
    height,
    margin,
    innerWidth,
    innerHeight,
    points: buildPoints(props, innerWidth, innerHeight, bandStep, xScale, yScale),
    xTicks: buildXTicks(uniqueTimes, props.xLabelFormat, xScale),
    yTicks: Scales.linearTicks([yMin, yMax], 5).map((v) => ({
      y: yScale(v),
      label: Format.axisValue(v),
    })),
    showGrid: props.showGrid,
  };
}

/** Hit-test nearest scatter point within 28pt in plot-local coordinates. */
export function scatterPointAt(scene: ScatterScene, px: number, py: number): number {
  if (px < -12 || py < -12 || px > scene.innerWidth + 12 || py > scene.innerHeight + 12) {
    return -1;
  }
  let best = -1;
  let bestDist = 28 * 28;
  for (const pt of scene.points) {
    const dx = pt.cx - px;
    const dy = pt.cy - py;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestDist) {
      bestDist = d2;
      best = pt.index;
    }
  }
  return best;
}

/** Visual opacity for a scatter point given hovered point or legend series. */
export function scatterPointOpacity(
  point: ScatterPointScene,
  hoveredPoint: number,
  hoveredSeries: number | null,
): number {
  if (hoveredSeries !== null) {
    return point.seriesIndex === hoveredSeries ? 1 : 0.22;
  }
  if (hoveredPoint < 0) {
    return 0.92;
  }
  if (point.index === hoveredPoint) {
    return 1;
  }
  return point.inactiveMode === 'blur' ? 0.25 : 0.35;
}

/** Accessible summary for an inspected scatter point. */
export function scatterSummary(point: ScatterPointScene): string {
  return `${point.fullDateLabel} — ${point.seriesLabel}: ${point.formattedValue}`;
}
