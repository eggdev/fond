import type {
  AreaChartOptions,
  CartesianChartOptions,
  LineChartOptions,
} from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianScene from '@repo/design-system/ui/cartesian-scene';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import type { CartesianModel, CartesianProps } from '@repo/design-system/ui/cartesian-state';
import * as ChartMotion from '@repo/design-system/ui/chart-motion';
import {
  area as makeArea,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStep,
  line as makeLine,
} from 'd3-shape';

/** A point mark, drawn with `dotPath` from chart-traces.ts. */
export type TraceDot = {
  x: number;
  y: number;
  r: number;
  kind: 'circle' | 'commit';
  token: string;
  active: boolean;
};

const curves = {
  natural: curveNatural,
  monotone: curveMonotoneX,
  linear: curveLinear,
  step: curveStep,
} as const;

type Box = { left: number; right: number; top: number; bottom: number };
function frame(props: CartesianProps, measure: (s: string) => number): Box {
  const widest = Math.max(0, ...props.valueTicks.map(measure));
  return {
    left: props.valueAxis ? widest + 12 : 12,
    right: 12,
    top: props.pointLabels === 'none' ? 12 : 26,
    bottom: props.categoryAxis ? 28 : 8,
  };
}

/** Each series' points: a line's value, or an area's band on the series below it. */
function seriesPoints(props: CartesianProps, x: (i: number) => number, y: (v: number) => number) {
  const piles = props.rows.map(() => 0);
  return props.series.map((_, j) =>
    props.rows.map((row, i) => {
      const given = row.values[j] ?? null;
      const value = given ?? 0;
      if (props.kind !== 'area') {
        return { x: x(i), y: y(value), y0: y(0), defined: given !== null };
      }
      const total = props.expanded
        ? row.values.reduce<number>((sum, v) => sum + (v ?? 0), 0) || 1
        : 1;
      const base = piles[i] ?? 0;
      piles[i] = base + value;
      return { x: x(i), y: y((base + value) / total), y0: y(base / total), defined: true };
    }),
  );
}

/** Everything a host draws for a line or an area chart at its measured size. */
export function traceScene(
  props: CartesianProps,
  model: CartesianModel,
  measure = (s: string) => model.widths[s] ?? s.length * 6.8,
) {
  const { width, height } = model;
  const box = frame(props, measure);
  const w = Math.max(0, width - box.left - box.right);
  const h = Math.max(0, height - box.top - box.bottom);
  const n = props.rows.length;
  const step = n > 1 ? w / (n - 1) : 0;
  const x = (i: number) => (n > 1 ? box.left + i * step : box.left + w / 2);
  const span = props.hi - props.lo || 1;
  const y = (v: number) => box.top + (h * (props.hi - v)) / span;
  const progress = props.reducedMotion
    ? 1
    : ChartMotion.chartEase(model.elapsed / CartesianState.drawMs(props));
  const hover = CartesianState.hoverOf(props, model);
  const curve = curves[props.curve];
  const points = seriesPoints(props, x, y);
  const paths = points.flatMap((series, j) => {
    const token = props.series[j]?.token ?? 'data-1';
    const edge = makeLine<(typeof series)[number]>()
      .defined((p) => p.defined)
      .x((p) => p.x)
      .y((p) => p.y)
      .curve(curve)(series);
    const fill =
      props.kind === 'area'
        ? makeArea<(typeof series)[number]>()
            .x((p) => p.x)
            .y0((p) => p.y0)
            .y1((p) => p.y)
            .curve(curve)(series)
        : null;
    return [
      ...(fill === null ? [] : [{ key: `fill-${j}`, d: fill, token, fill: true }]),
      ...(edge === null ? [] : [{ key: `edge-${j}`, d: edge, token, fill: false }]),
    ];
  });
  const dots: TraceDot[] = points.flatMap((series, j) =>
    series.flatMap((p, i) => {
      if (!p.defined) {
        return [];
      }
      const token = props.rows[i]?.token ?? props.series[j]?.token ?? 'data-1';
      const marks: TraceDot[] = [];
      if (props.dots && progress >= 1) {
        marks.push({ x: p.x, y: p.y, r: 3, kind: 'circle', token, active: false });
      }
      if (i === hover) {
        marks.push({ x: p.x, y: p.y, r: 5, kind: 'circle', token, active: true });
      }
      return marks;
    }),
  );
  const pointLabels =
    props.pointLabels === 'none' || progress < 1
      ? []
      : (points[0] ?? []).map((p, i) => {
          const row = props.rows[i];
          const label = props.pointLabels === 'value' ? row?.texts[0] : row?.heading;
          return CartesianScene.chartText(label ?? '', p.x, p.y - 12, 'middle', 0, 'fg');
        });
  const levels = [0, 1, 2, 3, 4].map((k) => k / 4);
  const categoryTicks = props.categoryAxis
    ? props.rows.map((row, i) => {
        // The end points sit on the plot edge, so their ticks move in to fit.
        const half = measure(row.tick) / 2;
        const at = Math.min(Math.max(x(i), half), width - half);
        return CartesianScene.chartText(row.tick, at, box.top + h + 8, 'middle', 0.71);
      })
    : [];
  const valueTicks = props.valueAxis
    ? levels.map((part, k) =>
        CartesianScene.chartText(
          props.valueTicks[k] ?? '',
          box.left - 8,
          box.top + h * (1 - part),
          'end',
        ),
      )
    : [];
  const focus = props.rows[hover];
  return {
    width,
    height,
    box,
    w,
    h,
    step,
    progress,
    paths,
    dots,
    grid: props.grid
      ? levels.map((part) => ({
          x1: box.left,
          y1: box.top + h * part,
          x2: box.left + w,
          y2: box.top + h * part,
        }))
      : [],
    texts: [
      ...CartesianScene.spacedTicks(categoryTicks, measure, width),
      ...valueTicks,
      ...pointLabels,
    ],
    hover,
    focus,
    /** The hovered category's guide line. */
    cursor: focus === undefined ? undefined : { x: x(hover), y1: box.top, y2: box.top + h },
    tip: model.tip,
    pointer: { x: model.x, y: model.y },
  };
}
export type TraceScene = ReturnType<typeof traceScene>;

/** The nearest category to a point, or -1 outside the plot. */
export function locateTrace(props: CartesianProps, model: CartesianModel, px: number, py: number) {
  const s = traceScene(props, model);
  const outside =
    px < s.box.left - 8 || px > s.box.left + s.w + 8 || py < s.box.top || py > s.box.top + s.h;
  if (outside || props.rows.length === 0) {
    return -1;
  }
  const index = s.step > 0 ? Math.round((px - s.box.left) / s.step) : 0;
  return Math.max(0, Math.min(props.rows.length - 1, index));
}

/** The hover message for the category `direction` steps from the current one. */
export function stepTrace(s: TraceScene, rows: number, direction: number) {
  const index = Math.max(0, Math.min(rows - 1, s.hover < 0 ? 0 : s.hover + direction));
  return { index, x: s.box.left + index * s.step, y: s.box.top + s.h / 2 };
}

/** The caller's rows as plain props, shared by lines and areas. */
function traceProps<M>(
  options: CartesianChartOptions<M>,
  kind: 'line' | 'area',
  reducedMotion: boolean,
  colorKey?: string,
) {
  const format = CartesianState.chartFormat(options);
  const series = CartesianState.visibleSeries(options);
  const rows = options.data.map((row) => {
    const category = String(row[options.xKey] ?? '');
    const values = series.map((s) => CartesianState.numeric(row[s.key]));
    const token = colorKey === undefined ? undefined : row[colorKey];
    return {
      tick: format.tick(category),
      heading: format.category(category),
      values,
      texts: values.map((v) => (v === null ? '' : format.value(v))),
      // Only a data role colors a row, as on a bar chart; any other value keeps the series token.
      ...(typeof token === 'string' && /^data-[1-9]$/u.test(token) && { token }),
    };
  });
  return {
    kind,
    title: options.title,
    rows,
    series: series.map((s) => ({ label: s.label, token: s.token })),
    grid: options.grid ?? true,
    categoryAxis: options.categoryAxis ?? true,
    valueAxis: options.valueAxis ?? false,
    stacked: false,
    horizontal: false,
    valueLabels: false,
    radius: 0,
    ...CartesianState.traceDefaults(options.key),
    ...(options.hoveredIndex !== undefined && { hovered: options.hoveredIndex ?? -1 }),
    reducedMotion,
    format,
  };
}

export function lineChartProps<M>(
  options: LineChartOptions<M>,
  reducedMotion: boolean,
): CartesianProps {
  const { format, ...base } = traceProps(options, 'line', reducedMotion, options.colorKey);
  const { lo, hi } = CartesianState.valueDomain(
    base.rows.flatMap((r) => r.values.flatMap((v) => (v === null ? [] : [v]))),
    options.max,
  );
  return {
    ...base,
    lo,
    hi,
    valueTicks: [0, 1, 2, 3, 4].map((k) => format.value(lo + ((hi - lo) * k) / 4)),
    curve: options.curve ?? 'natural',
    dots: options.dots === true,
    pointLabels: options.pointLabels ?? 'none',
  };
}

export function areaChartProps<M>(
  options: AreaChartOptions<M>,
  reducedMotion: boolean,
): CartesianProps {
  const { format, ...base } = traceProps(options, 'area', reducedMotion);
  const expanded = options.variant === 'expanded';
  const piles = base.rows.map((r) =>
    r.values.reduce<number>((sum, v) => sum + Math.max(0, v ?? 0), 0),
  );
  const { lo, hi } = expanded ? { lo: 0, hi: 1 } : CartesianState.valueDomain(piles, options.max);
  const share = new Intl.NumberFormat(options.locale, { style: 'percent' });
  return {
    ...base,
    lo,
    hi,
    valueTicks: [0, 1, 2, 3, 4].map((k) => {
      const at = lo + ((hi - lo) * k) / 4;
      return expanded ? share.format(at) : format.value(at);
    }),
    curve: options.curve ?? 'natural',
    expanded,
    gradient: options.gradient === true,
  };
}

/** Where the tooltip sits beside the hovered category's guide, flipped to stay inside the plot. */
export function traceTooltip(s: TraceScene, estimate: { width: number; height: number }) {
  if (s.cursor === undefined) {
    return;
  }
  const { x } = s.cursor;
  const y = s.pointer.y > 0 ? s.pointer.y : s.box.top + s.h / 2;
  const width = s.tip.width || estimate.width;
  const height = s.tip.height || estimate.height;
  return {
    x,
    y,
    right: x + 10 + width > s.box.left + s.w,
    bottom: y + 10 + height > s.box.top + s.h,
  };
}
