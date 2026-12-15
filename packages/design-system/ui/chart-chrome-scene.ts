import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import * as ChartChromeAxes from '@repo/design-system/ui/chart-chrome-axes';
import type { Plot, Tick } from '@repo/design-system/ui/chart-chrome-axes';
import type {
  ChartLegendItem,
  MiniAxis,
  MiniChartSpec,
  MiniColumn,
  MiniPath,
  MiniScene,
  MiniSeries,
  MiniState,
  MiniTooltip,
} from '@repo/design-system/ui/chart-chrome-options';
import {
  area as d3Area,
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
} from 'd3-shape';

const curves = { linear: curveLinear, monotone: curveMonotoneX, natural: curveNatural };
/** The opacity of a series that a legend row dims. */
const dimmed = 0.3;
/** Each bar group takes 80% of its band, and bars in a group sit 4 points apart. */
const groupShare = 0.8;
const barGap = 4;
/** The cursor panel is 148 points wide and, with two lines of text, 56 tall. */
const panelSize = { width: 148, height: 56 };

type Point = { x: number; y0: number; y1: number };

/** A rectangle with the same radius at each corner, kept within its own size. */
function roundedRect(x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  return `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
}

const isShown = (series: MiniSeries, state: MiniState) =>
  series.hidden !== true && !state.hidden.includes(series.key);

/** The series a chart draws now: not hidden by its spec or by a legend click. */
function visibleSeries(spec: MiniChartSpec, state: MiniState) {
  return spec.series.filter((series) => isShown(series, state));
}

const numberAt = (row: MiniChartSpec['data'][number], key: string) => {
  const value = row[key];
  return typeof value === 'number' ? value : 0;
};

/** The running total of each stack at each row: the lower and upper edge of each series. */
function stacks(spec: MiniChartSpec, shown: ReadonlyArray<MiniSeries>) {
  const edges = new Map<string, { lower: number; upper: number }[]>();
  const totals = new Map<string, number[]>();
  for (const series of shown) {
    const group = series.stackId ?? series.key;
    const running = totals.get(group) ?? spec.data.map(() => 0);
    edges.set(
      series.key,
      spec.data.map((row, index) => {
        const lower = running[index] ?? 0;
        const upper = lower + numberAt(row, series.key);
        running[index] = upper;
        return { lower, upper };
      }),
    );
    totals.set(group, running);
  }
  const top = Math.max(0, ...[...totals.values()].flat());
  return { edges, top };
}

const ticksOf = (axis: MiniAxis, labels: ReadonlyArray<string>) =>
  labels.map((text, index) => ({ index, text: axis.format ? axis.format(text) : text }));

/** The bars of one series at each row, in the group slot the series holds. */
function barShapes(
  spec: MiniChartSpec,
  series: MiniSeries,
  slot: number,
  slots: number,
  edges: ReadonlyArray<{ lower: number; upper: number }>,
  place: { center: (i: number) => number; band: number; value: (v: number) => number },
  opacity: number,
) {
  const vertical = spec.layout === 'vertical';
  const group = place.band * groupShare;
  const width = (group - barGap * (slots - 1)) / slots;
  return spec.data.map((_, index) => {
    const start = place.center(index) - group / 2 + slot * (width + barGap);
    const edge = edges[index] ?? { lower: 0, upper: 0 };
    const near = place.value(edge.lower);
    const far = place.value(edge.upper);
    const d = vertical
      ? roundedRect(Math.min(near, far), start, Math.abs(far - near), width, series.radius ?? 0)
      : roundedRect(start, Math.min(near, far), width, Math.abs(far - near), series.radius ?? 0);
    return ChartChromeAxes.path(`${series.key}-bar-${index}`, d, { fill: series.color, opacity });
  });
}

/** The line, area and dots of one series. */
function curveShapes(series: MiniSeries, points: ReadonlyArray<Point>, opacity: number) {
  const curve = curves[series.curve ?? 'linear'];
  const stroke =
    d3Line<Point>()
      .x((p) => p.x)
      .y((p) => p.y1)
      .curve(curve)(points) ?? '';
  const shapes: MiniPath[] = [];
  if (series.kind === 'area') {
    const fill =
      d3Area<Point>()
        .x((p) => p.x)
        .y0((p) => p.y0)
        .y1((p) => p.y1)
        .curve(curve)(points) ?? '';
    shapes.push(
      ChartChromeAxes.path(`${series.key}-area`, fill, {
        fill: series.color,
        fillOpacity: 0.4,
        opacity,
      }),
    );
  }
  shapes.push(
    ChartChromeAxes.path(`${series.key}-line`, stroke, {
      stroke: series.color,
      strokeWidth: series.width ?? 2,
      opacity,
    }),
  );
  if (series.dots !== undefined) {
    const dots = points
      .map((p) => ChartChromeAxes.circlePath(p.x, p.y1, series.dots ?? 3))
      .join(' ');
    shapes.push(ChartChromeAxes.path(`${series.key}-dots`, dots, { fill: series.color, opacity }));
  }
  return shapes;
}

type Frame = {
  readonly vertical: boolean;
  readonly plot: Plot;
  readonly shown: ReadonlyArray<MiniSeries>;
  readonly edges: ReturnType<typeof stacks>['edges'];
  readonly labels: ReadonlyArray<string>;
  readonly hasBars: boolean;
  /** Where the categories start, how far they reach and how wide one is. */
  readonly start: number;
  readonly extent: number;
  readonly band: number;
  readonly center: (index: number) => number;
  readonly value: (value: number) => number;
  readonly valueTicks: ReadonlyArray<Tick>;
  readonly categoryTicks: ReadonlyArray<Tick>;
};

/** The plot area: the chart less its margin and the strip that each shown axis takes. */
function plotOf(spec: MiniChartSpec): Plot {
  const xSize = spec.x.hide ? 0 : spec.x.size;
  const ySize = spec.y.hide ? 0 : spec.y.size;
  return {
    left: spec.margin.left + (spec.y.orientation === 'right' ? 0 : ySize),
    right: spec.width - spec.margin.right - (spec.y.orientation === 'right' ? ySize : 0),
    top: spec.margin.top + (spec.x.orientation === 'top' ? xSize : 0),
    bottom: spec.height - spec.margin.bottom - (spec.x.orientation === 'top' ? 0 : xSize),
  };
}

/** The scales of a chart: where each category and each value sits in the plot. */
function frameOf(spec: MiniChartSpec, state: MiniState): Frame {
  const vertical = spec.layout === 'vertical';
  const plot = plotOf(spec);
  const shown = visibleSeries(spec, state);
  const { edges, top } = stacks(spec, shown);
  const [low, high] = Scales.niceDomain([0, top], 5);
  const categoryAxis = vertical ? spec.y : spec.x;
  const labels = spec.data.map((row) => String(row[categoryAxis.dataKey ?? ''] ?? ''));
  const count = labels.length;
  const hasBars = shown.some((series) => series.kind === 'bar');
  const start = vertical ? plot.top : plot.left;
  const extent = vertical ? plot.bottom - plot.top : plot.right - plot.left;
  // Lines run from edge to edge, and bars sit in bands.
  const pointed = !hasBars && count > 1;
  const band = pointed ? extent / (count - 1) : extent / Math.max(count, 1);
  const center = pointed
    ? (index: number) => start + band * index
    : (index: number) => start + band * (index + 0.5);
  const share = (v: number) => (v - low) / (high - low || 1);
  const value = vertical
    ? (v: number) => plot.left + share(v) * (plot.right - plot.left)
    : (v: number) => plot.bottom - share(v) * (plot.bottom - plot.top);
  const valueAxis = vertical ? spec.x : spec.y;
  return {
    vertical,
    plot,
    shown,
    edges,
    labels,
    hasBars,
    start,
    extent,
    band,
    center,
    value,
    valueTicks: Scales.linearTicks([low, high], 5).map((v) => ({
      at: value(v),
      text: valueAxis.format?.(v) ?? Format.axisValue(v),
    })),
    categoryTicks: ticksOf(categoryAxis, labels).map((tick) => ({
      at: center(tick.index),
      text: tick.text,
    })),
  };
}

/** The faded grid and, over an inspected row, a band behind its bars or a dashed line through its points. */
function gridShapes(spec: MiniChartSpec, frame: Frame, hovered: number) {
  const { plot, vertical, center, band } = frame;
  const paths: MiniPath[] = [];
  if (spec.grid.horizontal) {
    for (const tick of vertical ? frame.categoryTicks : frame.valueTicks) {
      paths.push(
        ChartChromeAxes.path(`grid-h-${tick.at}`, `M${plot.left},${tick.at} H${plot.right}`, {
          stroke: 'line',
          opacity: 0.6,
        }),
      );
    }
  }
  if (spec.grid.vertical) {
    for (const tick of vertical ? frame.valueTicks : frame.categoryTicks) {
      paths.push(
        ChartChromeAxes.path(`grid-v-${tick.at}`, `M${tick.at},${plot.top} V${plot.bottom}`, {
          stroke: 'line',
          opacity: 0.6,
        }),
      );
    }
  }
  if (hovered < 0 || hovered >= frame.labels.length) {
    return paths;
  }
  const at = center(hovered);
  const width = plot.right - plot.left;
  const height = plot.bottom - plot.top;
  if (!frame.hasBars) {
    paths.push(
      ChartChromeAxes.path('cursor', `M${at},${plot.top} V${plot.bottom}`, {
        stroke: 'lineStrong',
        dash: true,
      }),
    );
  } else if (vertical) {
    paths.push(
      ChartChromeAxes.path(
        'cursor',
        `M${plot.left},${at - band / 2} h${width} v${band} h${-width} Z`,
        {
          fill: 'hover',
          fillOpacity: 0.5,
        },
      ),
    );
  } else {
    paths.push(
      ChartChromeAxes.path(
        'cursor',
        `M${at - band / 2},${plot.top} h${band} v${height} h${-band} Z`,
        {
          fill: 'hover',
          fillOpacity: 0.5,
        },
      ),
    );
  }
  return paths;
}

/** The bars, lines and areas of the shown series, each dimmed while a legend row holds another. */
function seriesShapes(spec: MiniChartSpec, frame: Frame, state: MiniState) {
  const slotOf = new Map<string, number>();
  for (const series of frame.shown.filter((s) => s.kind === 'bar')) {
    const group = series.stackId ?? series.key;
    if (!slotOf.has(group)) {
      slotOf.set(group, slotOf.size);
    }
  }
  const { center, band, value } = frame;
  return frame.shown.flatMap((series) => {
    const opacity = state.active !== '' && state.active !== series.key ? dimmed : 1;
    const own = frame.edges.get(series.key) ?? [];
    if (series.kind === 'bar') {
      const slot = slotOf.get(series.stackId ?? series.key) ?? 0;
      return barShapes(spec, series, slot, slotOf.size, own, { center, band, value }, opacity);
    }
    const points = own.map((edge, index) => ({
      x: center(index),
      y0: value(edge.lower),
      y1: value(edge.upper),
    }));
    return curveShapes(series, points, opacity);
  });
}

/** The area of each row: a column across the plot, or a row across it for a vertical chart. */
function columnsOf(frame: Frame): MiniColumn[] {
  const { plot, start, extent, band, center } = frame;
  return frame.labels.map((label, index) => {
    const from = Math.max(start, center(index) - band / 2);
    const length = Math.min(start + extent, center(index) + band / 2) - from;
    return frame.vertical
      ? { index, x: plot.left, y: from, width: plot.right - plot.left, height: length, label }
      : { index, x: from, y: plot.top, width: length, height: plot.bottom - plot.top, label };
  });
}

/** The geometry of a mini chart: the grid, the axes, the series and the area of each row. */
export function miniChartScene(spec: MiniChartSpec, state: MiniState): MiniScene {
  const frame = frameOf(spec, state);
  const { vertical, plot } = frame;
  const xAxis = ChartChromeAxes.axisShapes(
    'x',
    spec.x,
    vertical ? frame.valueTicks : frame.categoryTicks,
    plot,
    spec.x.orientation ?? 'bottom',
  );
  const yAxis = ChartChromeAxes.axisShapes(
    'y',
    spec.y,
    vertical ? frame.categoryTicks : frame.valueTicks,
    plot,
    spec.y.orientation ?? 'left',
  );
  return {
    id: spec.id,
    title: spec.title,
    desc: spec.desc ?? '',
    width: spec.width,
    height: spec.height,
    paths: [
      ...gridShapes(spec, frame, state.hovered),
      ...seriesShapes(spec, frame, state),
      ...xAxis.paths,
      ...yAxis.paths,
    ],
    texts: [...xAxis.texts, ...yAxis.texts],
    columns: columnsOf(frame),
  };
}

/** The tooltip of one row: its category and the value of each shown series. */
export function miniTooltip(spec: MiniChartSpec, state: MiniState, index: number): MiniTooltip {
  const row = spec.data[index];
  const categoryKey = (spec.layout === 'vertical' ? spec.y : spec.x).dataKey ?? '';
  return {
    label: String(row?.[categoryKey] ?? ''),
    rows: visibleSeries(spec, state).map((series) => ({
      key: series.key,
      name: series.label,
      value: String(row ? numberAt(row, series.key) : 0),
      color: series.color,
    })),
  };
}

/** The share of a legend row's maximum that its figure reaches, from 0 to 100. */
export function legendShare(item: ChartLegendItem) {
  return item.maxValue === undefined || item.maxValue <= 0
    ? 0
    : Math.min(100, Math.max(0, (item.value / item.maxValue) * 100));
}

/**
 * The spot of a tooltip that follows the cursor: 16 points beside it, flipped to the left near the
 * far edge, and kept inside the card vertically.
 */
export function cursorPanelAt(
  box: { readonly width: number; readonly height: number },
  at: { readonly x: number; readonly y: number },
  size: { readonly width: number; readonly height: number } = panelSize,
  offset = 16,
) {
  const flip = at.x + offset + size.width > box.width;
  return {
    left: Math.max(0, flip ? at.x - offset - size.width : at.x + offset),
    top: Math.max(offset, Math.min(at.y - size.height / 2, box.height - size.height - offset)),
  };
}
