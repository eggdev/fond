import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Geometry from '@repo/design-system/ui/advanced-cartesian/geometry';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import { selectEvenlySpacedIndices } from '@repo/design-system/ui/advanced-cartesian/x-ticks';
import type { AdvancedSeriesProps } from '@repo/design-system/ui/advanced-series-state';

/** The plot's margin on every side, as in the source time-series charts. */
export const advancedSeriesMargin = 40;
/** The size drawn before the plot is measured: the source's 960px stage at a 2:1 ratio. */
const fallbackSize = { width: 960, height: 480 } as const;
/** Half the date pill's width: axis labels under it hide, and fade over the next 20px. */
const tickerHalfWidth = 50;
const fadeBuffer = 20;
const boxOffset = 16;
/** The tooltip width the source assumes before it measures the panel. */
const boxEstimate = 180;

type Segment = { readonly value: string; readonly start: number };

/** Consecutive equal values collapse into one segment of the date pill's rolling stack. */
function segments(values: ReadonlyArray<string>) {
  const result: Segment[] = [];
  for (const [start, value] of values.entries()) {
    if (result.at(-1)?.value !== value) {
      result.push({ value, start });
    }
  }
  return result;
}

function segmentAt(list: ReadonlyArray<Segment>, index: number) {
  for (let i = list.length - 1; i >= 0; i--) {
    if ((list[i]?.start ?? 0) <= index) {
      return i;
    }
  }
  return 0;
}

/** Everything both hosts draw at rest, in plot pixels. `x` values are inside the margin unless named `container`. */
export function advancedSeriesScene(props: AdvancedSeriesProps, width: number, height: number) {
  const size = width > 0 && height > 0 ? { width, height } : fallbackSize;
  const margin = advancedSeriesMargin;
  const innerWidth = Math.max(0, size.width - margin * 2);
  const innerHeight = Math.max(0, size.height - margin * 2);
  const first = props.times[0] ?? 0;
  const span = (props.times.at(-1) ?? first) - first;
  const xs = props.times.map((time) =>
    span > 0 ? ((time - first) / span) * innerWidth : innerWidth / 2,
  );
  const domain = Scales.niceDomain(
    Scales.timeSeriesYDomain(props.series.flatMap((series) => series.values)),
  );
  const range = domain[1] - domain[0];
  const y = (value: number) =>
    range > 0 ? innerHeight * (1 - (value - domain[0]) / range) : innerHeight / 2;
  const labels = props.times.map((time) => Format.shortDate(new Date(time)));
  const parts = labels.map((label) => label.split(' '));
  return {
    ...size,
    kind: props.kind,
    innerWidth,
    innerHeight,
    xs,
    times: props.times,
    labels,
    yTicks: Scales.linearTicks(domain, 5).map((value) => ({
      value,
      y: y(value),
      label: Format.axisValue(value),
    })),
    xTicks: selectEvenlySpacedIndices(xs.length, 5).map((index) => ({
      index,
      container: (xs[index] ?? 0) + margin,
      label: labels[index] ?? '',
    })),
    months: segments(parts.map((part) => part[0] ?? '')),
    days: segments(parts.map((part) => part[1] ?? '')),
    series: props.series.map((series, index) => {
      const points = series.values.map((value, i) => ({ x: xs[i] ?? 0, y: y(value) }));
      return {
        key: series.key,
        color: series.color,
        index,
        values: series.values,
        points,
        line: Geometry.seriesLinePath(props.kind, points),
        area: props.kind === 'area' ? Geometry.seriesAreaPath(points, innerHeight) : '',
        segments: Geometry.seriesSegments(props.kind, points),
      };
    }),
    /** One hit column per row, split halfway to its neighbours, as the source's nearest-date lookup. */
    columns: xs.map((x, i) => {
      const left = i === 0 ? 0 : (x + (xs[i - 1] ?? x)) / 2;
      const right = i === xs.length - 1 ? innerWidth : (x + (xs[i + 1] ?? x)) / 2;
      return { index: i, x: left, width: Math.max(0, right - left) };
    }),
  };
}
export type AdvancedSeriesScene = ReturnType<typeof advancedSeriesScene>;

/** The row nearest a point inside the plot (ties go to the earlier row), or -1 outside it. */
export function advancedSeriesIndexAt(scene: AdvancedSeriesScene, x: number, y: number) {
  if (x < 0 || y < 0 || x > scene.innerWidth || y > scene.innerHeight) {
    return -1;
  }
  const column = scene.columns.find((entry) => x <= entry.x + entry.width);
  return column?.index ?? scene.columns.length - 1;
}

/** How much a series shows: dimmed while the chart is inspected or another legend row is hovered. */
export function advancedSeriesOpacity(
  scene: AdvancedSeriesScene,
  index: number,
  hovered: number,
  legend: number | null,
) {
  const dimmed = hovered >= 0 || (legend !== null && legend !== index);
  if (!dimmed) {
    return 1;
  }
  return scene.kind === 'area' ? 0.6 : 0.3;
}

/**
 * Where the tooltip sits: 16px right of the crosshair, or left of it when it
 * would overflow. A measured panel is placed by its left edge, as the source
 * places it; before the measure, a left-side panel hangs from its right edge.
 */
function placeBox(scene: AdvancedSeriesScene, container: number, boxWidth: number) {
  const flipped = container + (boxWidth > 0 ? boxWidth : boxEstimate) + boxOffset > scene.width;
  const top = advancedSeriesMargin;
  if (!flipped) {
    return { flipped, top, left: container + boxOffset };
  }
  return boxWidth > 0
    ? { flipped, top, left: container - boxOffset - boxWidth }
    : { flipped, top, right: scene.width - container + boxOffset };
}

/** What the inspected row shows: the crosshair, dots, tooltip, date pill and highlighted span. */
export function advancedSeriesHover(scene: AdvancedSeriesScene, index: number, boxWidth: number) {
  const x = scene.xs[index];
  const time = scene.times[index];
  if (x === undefined || time === undefined) {
    return null;
  }
  const container = x + advancedSeriesMargin;
  const label = scene.labels[index];
  const from = Math.max(0, index - 1);
  const to = Math.min(scene.xs.length - 1, index + 1);
  const bandX = scene.xs[from] ?? x;
  return {
    index,
    x,
    container,
    title: Format.weekdayDate(new Date(time)),
    dots: scene.series.map((series) => ({
      key: series.key,
      color: series.color,
      y: series.points[index]?.y ?? 0,
    })),
    rows: scene.series.map((series) => ({
      key: series.key,
      color: series.color,
      value: Format.groupedInteger(series.values[index] ?? 0),
    })),
    band: { x: bandX, width: Math.max(0, (scene.xs[to] ?? x) - bandX) },
    spans: scene.series.map((series) =>
      Geometry.seriesSpanPath(series.points, series.segments, from, to),
    ),
    month: segmentAt(scene.months, index),
    day: segmentAt(scene.days, index),
    box: placeBox(scene, container, boxWidth),
    tickOpacity: scene.xTicks.map((tick) => {
      const distance = Math.abs(tick.container - container);
      if (distance < tickerHalfWidth || tick.label === label) {
        return 0;
      }
      return distance < tickerHalfWidth + fadeBuffer
        ? (distance - tickerHalfWidth) / fadeBuffer
        : 1;
    }),
  };
}
export type AdvancedSeriesHover = NonNullable<ReturnType<typeof advancedSeriesHover>>;

/** The inspected row read aloud: its date and each series' value. */
export function advancedSeriesSummary(hover: AdvancedSeriesHover) {
  return `${hover.title}: ${hover.rows.map((row) => `${row.key} ${row.value}`).join(', ')}`;
}
