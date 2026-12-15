import { arc as d3Arc } from 'd3-shape';

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
const mod = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;

/** Renderer-neutral geometry for pie and donut charts. */
export type PieDatum = {
  readonly label: string;
  readonly value: number;
  readonly color?: string;
};

export type PieGeometryOptions = {
  readonly width?: number;
  readonly height?: number;
  readonly innerRadius?: number;
  readonly outerRadius?: number;
  /** Angles are in radians, as in d3: zero at 12 o'clock, positive clockwise. */
  readonly startAngle?: number;
  readonly endAngle?: number;
  readonly padAngle?: number;
  readonly cornerRadius?: number;
  /** How far a hovered slice moves or grows. It also reserves room inside the box. */
  readonly hoverOffset?: number;
  readonly data?: ReadonlyArray<PieDatum>;
  readonly colors?: ReadonlyArray<string>;
  readonly labels?: 'none' | 'inside' | 'outside';
  readonly legend?: boolean;
};

export type PiePoint = { readonly x: number; readonly y: number };
/** @public */
export type PieArc = {
  readonly index: number;
  readonly label: string;
  readonly value: number;
  readonly color: string;
  readonly startAngle: number;
  readonly endAngle: number;
  readonly innerRadius: number;
  readonly outerRadius: number;
  readonly cornerRadius: number;
  readonly path: string;
  /** The slice with its outer radius grown by the hover offset (the `grow` hover effect). */
  readonly grownPath: string;
  /** Unit vector of the slice's middle angle on screen (the `translate` hover effect). */
  readonly direction: PiePoint;
  readonly centroid: PiePoint;
  readonly labelPoint: PiePoint;
};

const defaultPieColors = ['#5e6ad2', '#4851ad', '#33388a', '#1f2168', '#0e0947'] as const;
/** Data with the chart palette filled in where an item has no color. */
export function withPieColors(
  data: ReadonlyArray<PieDatum>,
): ReadonlyArray<PieDatum & { readonly color: string }> {
  return data.map((item, index) => ({
    ...item,
    color: item.color ?? defaultPieColors[index % defaultPieColors.length] ?? defaultPieColors[0],
  }));
}
export const advancedPieData = [
  { label: 'Chrome', value: 420, color: defaultPieColors[0] },
  { label: 'Safari', value: 260, color: defaultPieColors[1] },
  { label: 'Firefox', value: 180, color: defaultPieColors[2] },
  { label: 'Edge', value: 120, color: defaultPieColors[3] },
  { label: 'Other', value: 60, color: defaultPieColors[4] },
] as const satisfies ReadonlyArray<PieDatum>;
export const advancedPieShuffleData = [
  { label: 'Chrome', value: 250, color: defaultPieColors[0] },
  { label: 'Safari', value: 340, color: defaultPieColors[1] },
  { label: 'Firefox', value: 90, color: defaultPieColors[2] },
  { label: 'Edge', value: 210, color: defaultPieColors[3] },
  { label: 'Other', value: 140, color: defaultPieColors[4] },
] as const satisfies ReadonlyArray<PieDatum>;

function polar(cx: number, cy: number, radius: number, angle: number): PiePoint {
  return { x: cx + Math.sin(angle) * radius, y: cy - Math.cos(angle) * radius };
}

function labelAnchor(
  labels: PieGeometryOptions['labels'],
  right: boolean,
): 'middle' | 'start' | 'end' {
  if (labels === 'inside') {
    return 'middle';
  }
  return right ? 'start' : 'end';
}

function pathFor(
  inner: number,
  outer: number,
  start: number,
  end: number,
  pad: number,
  corner: number,
) {
  if (!(outer > inner) || Math.abs(end - start) < 1e-10) {
    return '';
  }
  return (
    d3Arc<{ readonly cx: number; readonly cy: number }>()
      .innerRadius(inner)
      .outerRadius(outer)
      .cornerRadius(corner)
      .padAngle(pad)
      .startAngle(start)
      .endAngle(end)({ cx: 0, cy: 0 }) ?? ''
  );
}

const TAU = Math.PI * 2;

/** d3's `pie` layout: the pad is shared out as extra angle on every slice, in data order. */
function layout(values: ReadonlyArray<number>, start: number, end: number, gap: number) {
  const sum = values.reduce((total, value) => total + value, 0);
  const sweep = Math.min(TAU, Math.max(-TAU, end - start));
  const pad = values.length ? Math.min(Math.abs(sweep) / values.length, Math.max(0, gap)) : 0;
  const step = sweep < 0 ? -pad : pad;
  const scale = sum ? (sweep - values.length * step) / sum : 0;
  let cursor = start;
  return values.map((value) => {
    const slice = { start: cursor, end: cursor + value * scale + step, pad };
    cursor = slice.end;
    return slice;
  });
}

/** Computes pie/donut slices, gaps, rounded-corner metadata, labels and legend data. */
export function pieGeometry(options: PieGeometryOptions = {}) {
  const width = Math.max(0, options.width ?? 250);
  const height = Math.max(0, options.height ?? width);
  const cx = width / 2;
  const cy = height / 2;
  const maxRadius = Math.max(0, Math.min(width, height) / 2);
  const outerRadius = clamp(options.outerRadius ?? maxRadius, 0, maxRadius);
  const innerRadius = clamp(options.innerRadius ?? 0, 0, outerRadius);
  const startAngle = options.startAngle ?? -Math.PI / 2;
  const endAngle = options.endAngle ?? startAngle + Math.PI * 2;
  const padAngle = Math.max(0, options.padAngle ?? 0);
  const cornerRadius = clamp(options.cornerRadius ?? 0, 0, (outerRadius - innerRadius) / 2);
  const data = options.data ?? advancedPieData;
  const total = data.reduce(
    (sum, item) => sum + (Number.isFinite(item.value) && item.value > 0 ? item.value : 0),
    0,
  );
  const hoverOffset = Math.max(0, options.hoverOffset ?? 10);
  const values = data.map((item) =>
    Number.isFinite(item.value) && item.value > 0 ? item.value : 0,
  );
  const slices = layout(values, startAngle, endAngle, padAngle);
  const boundedArcs: PieArc[] = data.map((item, index) => {
    const slice = slices[index] ?? { start: startAngle, end: startAngle, pad: 0 };
    const mid = (slice.start + slice.end) / 2;
    const color =
      item.color ??
      options.colors?.[index % (options.colors.length || 1)] ??
      defaultPieColors[index % defaultPieColors.length] ??
      defaultPieColors[0];
    return {
      index,
      label: item.label,
      value: item.value,
      color,
      startAngle: slice.start,
      endAngle: slice.end,
      innerRadius,
      outerRadius,
      cornerRadius,
      path: pathFor(innerRadius, outerRadius, slice.start, slice.end, slice.pad, cornerRadius),
      grownPath: pathFor(
        innerRadius,
        outerRadius + hoverOffset,
        slice.start,
        slice.end,
        slice.pad,
        cornerRadius,
      ),
      direction: { x: Math.sin(mid), y: -Math.cos(mid) },
      centroid: polar(cx, cy, (innerRadius + outerRadius) / 2, mid),
      labelPoint: polar(
        cx,
        cy,
        options.labels === 'inside' ? (innerRadius + outerRadius) / 2 : outerRadius + 14,
        mid,
      ),
    };
  });
  const labels =
    (options.labels ?? 'none') === 'none'
      ? []
      : boundedArcs.map((arc) => ({
          index: arc.index,
          text: arc.label,
          value: arc.value,
          color: arc.color,
          x: arc.labelPoint.x,
          y: arc.labelPoint.y,
          anchor: labelAnchor(options.labels, arc.labelPoint.x >= cx),
        }));
  const legend = options.legend
    ? boundedArcs.map(({ index, label, value, color }) => ({ index, label, value, color }))
    : [];
  return {
    width,
    height,
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    padAngle,
    cornerRadius,
    hoverOffset,
    total,
    arcs: boundedArcs,
    labels,
    legend,
  };
}
export type PieGeometry = ReturnType<typeof pieGeometry>;

/** Donut geometry is the same slice model with a nonzero inner radius by default. */
export function donutGeometry(options: PieGeometryOptions = {}) {
  const outer =
    options.outerRadius ??
    Math.min(options.width ?? 250, options.height ?? options.width ?? 250) / 2;
  return pieGeometry({
    ...options,
    outerRadius: outer,
    innerRadius: options.innerRadius ?? outer * 0.56,
  });
}
/** @public */
export type DonutGeometry = ReturnType<typeof donutGeometry>;

export function pieHit(scene: PieGeometry, x: number, y: number) {
  const radius = Math.hypot(x - scene.cx, y - scene.cy);
  if (radius < scene.innerRadius || radius > scene.outerRadius) {
    return -1;
  }
  // d3 angles: zero at 12 o'clock, clockwise.
  const angle = radius === 0 ? 0 : Math.atan2(x - scene.cx, scene.cy - y);
  return scene.arcs.findIndex((arc) => {
    const sweep = arc.endAngle - arc.startAngle;
    const delta =
      sweep >= 0
        ? mod(angle - arc.startAngle, Math.PI * 2)
        : mod(arc.startAngle - angle, Math.PI * 2);
    return delta <= Math.abs(sweep) + 1e-9;
  });
}
export function pieTooltip(scene: PieGeometry, index: number) {
  const arc = scene.arcs[index];
  return arc
    ? { label: arc.label, value: arc.value, color: arc.color, x: arc.centroid.x, y: arc.centroid.y }
    : undefined;
}

/** The scene of an advanced pie: a square `size` box with `hoverOffset` of room around the pie. */
export function advancedPieScene(options: PieGeometryOptions & { readonly size?: number }) {
  const size = options.size ?? options.width ?? 250;
  const hoverOffset = options.hoverOffset ?? 10;
  return pieGeometry({
    ...options,
    width: size,
    height: size,
    hoverOffset,
    outerRadius: options.outerRadius ?? size / 2 - hoverOffset,
  });
}

/** The box and type sizes of the text in a donut hole, which scale with the hole as the source's container units do. */
export function pieCenterMetrics(innerRadius: number) {
  const box = Math.max(0, innerRadius * 2 - 16);
  return {
    box,
    value: clamp(box * 0.22, 12, 30),
    label: clamp(box * 0.09, 10, 12),
  };
}

const pathCommand = /([MLAZ])([^MLAZ]*)/gu;
const round = (value: number) => String(Math.round(value * 1000) / 1000);

/** An arc command's numbers: its radii, rotation and flags stay put, its end point moves. */
const arcAxes = [0, 0, 0, 0, 0, 1, 2];

/** Moves one number of a command: kind 1 is an x coordinate, 2 a y coordinate, 0 neither. */
function moved(command: string, index: number, value: number, dx: number, dy: number) {
  const kind = command === 'A' ? (arcAxes[index] ?? 0) : (index % 2) + 1;
  if (kind === 0) {
    return round(value);
  }
  return round(value + (kind === 1 ? dx : dy));
}

/**
 * Moves an absolute path made of M, L, A and Z commands (what d3's arc writes) by dx and dy,
 * for hosts that draw a path without a group transform.
 */
export function translatePath(path: string, dx: number, dy: number): string {
  return path.replace(pathCommand, (_, command: string, args: string) => {
    if (command === 'Z') {
      return 'Z';
    }
    const numbers = args.split(',').filter(Boolean).map(Number);
    return `${command}${numbers.map((value, index) => moved(command, index, value, dx, dy)).join(',')}`;
  });
}
