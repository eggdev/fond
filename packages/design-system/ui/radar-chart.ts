import { variants } from '@repo/design-system/ui/radar-chart-variants';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const radarChartNames = [
  'chart-radar',
  'chart-radar-dots',
  'chart-radar-grid-circle-fill',
  'chart-radar-grid-circle-no-lines',
  'chart-radar-grid-circle',
  'chart-radar-grid-custom',
  'chart-radar-grid-fill',
  'chart-radar-grid-none',
  'chart-radar-icons',
  'chart-radar-label-custom',
  'chart-radar-legend',
  'chart-radar-lines-only',
  'chart-radar-multiple',
  'chart-radar-radius',
] as const;
export type RadarChartName = (typeof radarChartNames)[number];

export function radarDemos<T>(render: (name: RadarChartName) => T) {
  return {
    'chart-radar': () => render('chart-radar'),
    'chart-radar-dots': () => render('chart-radar-dots'),
    'chart-radar-grid-circle-fill': () => render('chart-radar-grid-circle-fill'),
    'chart-radar-grid-circle-no-lines': () => render('chart-radar-grid-circle-no-lines'),
    'chart-radar-grid-circle': () => render('chart-radar-grid-circle'),
    'chart-radar-grid-custom': () => render('chart-radar-grid-custom'),
    'chart-radar-grid-fill': () => render('chart-radar-grid-fill'),
    'chart-radar-grid-none': () => render('chart-radar-grid-none'),
    'chart-radar-icons': () => render('chart-radar-icons'),
    'chart-radar-label-custom': () => render('chart-radar-label-custom'),
    'chart-radar-legend': () => render('chart-radar-legend'),
    'chart-radar-lines-only': () => render('chart-radar-lines-only'),
    'chart-radar-multiple': () => render('chart-radar-multiple'),
    'chart-radar-radius': () => render('chart-radar-radius'),
  } satisfies globalThis.Record<RadarChartName, () => T>;
}

export type RadarDatum = {
  readonly label: string;
  readonly values: Readonly<globalThis.Record<string, number>>;
};
export type RadarSeries = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly fillOpacity: number;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly dots: boolean;
};
export type RadarChartOptions = {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly data?: ReadonlyArray<RadarDatum> | undefined;
};

const RadarModel = Schema.Struct({
  /** The inspected axis, or -1 when nothing is inspected. */
  index: Schema.Int,
  /** Where the pointer is, in the chart's own units. */
  x: Schema.Number,
  y: Schema.Number,
  /** The last measured size of the tooltip card, in the same units. */
  width: Schema.Number,
  height: Schema.Number,
});
type RadarModelType = typeof RadarModel.Type;
export const radarMessages = {
  Hover: { index: Schema.Int, x: Schema.Number, y: Schema.Number },
  Sized: { width: Schema.Number, height: Schema.Number },
} as const;
export const RadarMessage = UiSchema.TaggedEnum(radarMessages);
export const radarSpec = {
  name: 'DesignSystemRadarChart',
  props: Schema.Struct({
    name: Schema.Literals(radarChartNames),
    width: Schema.optional(Schema.Number),
    height: Schema.optional(Schema.Number),
    data: Schema.optional(
      Schema.Array(
        Schema.Struct({
          label: Schema.String,
          values: Schema.Record(Schema.String, Schema.Number),
        }),
      ),
    ),
  }),
  model: RadarModel,
  message: RadarMessage,
};
export const radarBehavior = {
  init: (): RadarModelType => ({ index: -1, x: 0, y: 0, width: 0, height: 0 }),
  update: {
    Hover: (
      { model }: { model: RadarModelType },
      { index, x, y }: { index: number; x: number; y: number },
    ) => (index < 0 ? { ...model, index } : { ...model, index, x, y }),
    Sized: (
      { model }: { model: RadarModelType },
      { width, height }: { width: number; height: number },
    ) => (width > 0 && height > 0 ? { ...model, width, height } : model),
  },
};

type Point = { readonly x: number; readonly y: number };

/** The ticks `recharts` draws on a radius axis that starts at 0: five, evenly spaced and round. */
const clean = (value: number) => Number(value.toPrecision(12));

export function radarTicks(maximum: number) {
  const count = 5;
  const rough = Math.max(maximum, 1) / (count - 1);
  const digits = Math.floor(Math.log10(rough)) + 1;
  const unit = 10 ** digits;
  const scale = digits === 1 ? 0.1 : 0.05;
  let correction = 0;
  let step = clean(clean((Math.ceil(clean(rough / unit / scale)) + correction) * scale) * unit);
  while (Math.ceil(clean(maximum / step)) + 1 > count) {
    correction += 1;
    step = clean(clean((Math.ceil(clean(rough / unit / scale)) + correction) * scale) * unit);
  }
  return globalThis.Array.from({ length: count }, (_, index) => clean(step * index));
}

function point(cx: number, cy: number, radius: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  return { x: cx + Math.cos(radians) * radius, y: cy - Math.sin(radians) * radius };
}
function polygonPath(points: ReadonlyArray<Point>) {
  return points.length ? `M${points.map(({ x, y }) => `${x},${y}`).join(' L')}Z` : '';
}

const legendHeights = { squares: 60, icons: 68 } as const;

/** Builds renderer-neutral radar geometry the way the source's `recharts` lays out a 250px chart. */
export function radarChartGeometry(name: RadarChartName, options: RadarChartOptions = {}) {
  const variant = variants[name];
  const width = Math.max(1, options.width ?? 250);
  const height = Math.max(1, options.height ?? 250);
  const { margin } = variant;
  const legendHeight = variant.legend ? legendHeights[variant.legend] : 0;
  const plotWidth = Math.max(1, width - margin.left - margin.right);
  const plotHeight = Math.max(1, height - margin.top - margin.bottom - legendHeight);
  const cx = margin.left + plotWidth / 2;
  const cy = height / 2;
  const radius = Math.max(0, (Math.min(plotWidth, plotHeight) / 2) * 0.8);
  const data = options.data ?? variant.data;
  const count = Math.max(1, data.length);
  const angles = data.map((_, index) => 90 - (360 * index) / count);
  const peak = Math.max(
    1,
    ...data.flatMap((datum) => variant.series.map((item) => datum.values[item.key] ?? 0)),
  );
  const ticks = radarTicks(peak);
  const domain = ticks.at(-1) ?? peak;
  const at = (degrees: number, length: number) => point(cx, cy, length, degrees);
  const axes = data.map((datum, index) => {
    const degrees = angles[index] ?? 0;
    const edge = at(degrees, radius);
    const label = at(degrees, radius + 8);
    const cosine = Math.cos((degrees * Math.PI) / 180);
    let anchor: 'end' | 'middle' | 'start' = 'middle';
    if (cosine > 1e-5) {
      anchor = 'start';
    } else if (cosine < -1e-5) {
      anchor = 'end';
    }
    return {
      index,
      label: datum.label,
      edge,
      x: label.x,
      y: label.y,
      anchor,
      valueText: `${datum.values['desktop'] ?? 0}/${datum.values['mobile'] ?? 0}`,
    };
  });
  const polygons = variant.series.map((item) => {
    const points = data.map((datum, index) =>
      at(angles[index] ?? 0, (radius * Math.max(0, datum.values[item.key] ?? 0)) / domain),
    );
    return { ...item, points, path: polygonPath(points) };
  });
  let ringRadii: number[] = [];
  if (variant.grid !== 'none') {
    ringRadii =
      variant.customRadius === undefined
        ? ticks.map((tick) => (radius * tick) / domain)
        : [variant.customRadius];
  }
  const grids = ringRadii.map((ring) => {
    const points = angles.map((degrees) => at(degrees, ring));
    return {
      radius: ring,
      circle: variant.grid === 'circle',
      path: polygonPath(points),
    };
  });
  const radiusAngle = variant.radiusAxisAngle;
  return {
    name,
    title: variant.title,
    variant,
    width,
    height,
    cx,
    cy,
    radius,
    margin,
    bounds: { x: margin.left, y: margin.top, width: plotWidth, height: plotHeight },
    data,
    series: variant.series,
    ticks,
    domain,
    axes: variant.axis === 'none' ? [] : axes,
    radiusAxis:
      radiusAngle === undefined
        ? []
        : ticks.map((value) => ({
            value,
            ...at(radiusAngle, (radius * value) / domain),
            rotate: 90 - radiusAngle,
          })),
    polygons,
    grids,
    radialLines: variant.radialLines ? axes.map((axis) => axis.edge) : [],
    legend: variant.legend
      ? variant.series.map(({ key, label, color }) => ({
          key,
          label,
          color,
          icon: key === 'desktop' ? ('ArrowDownFromLine' as const) : ('ArrowUpFromLine' as const),
        }))
      : [],
  };
}
/** @public */
export type RadarChartGeometry = ReturnType<typeof radarChartGeometry>;

/** The axis a pointer at (x, y) inspects: the nearest one, while inside the outer ring. */
export function radarHit(scene: RadarChartGeometry, x: number, y: number) {
  const dx = x - scene.cx;
  const dy = scene.cy - y;
  if (scene.data.length === 0 || Math.hypot(dx, dy) > scene.radius) {
    return -1;
  }
  if (dx === 0 && dy === 0) {
    return 0;
  }
  const clockwise = (90 - (Math.atan2(dy, dx) * 180) / Math.PI + 720) % 360;
  return Math.round(clockwise / (360 / scene.data.length)) % scene.data.length;
}

/**
 * What a pointer at (x, y) inspects. As in `recharts`, the tooltip anchors to the point on the
 * inspected axis' angle at the pointer's distance from the center, not to the pointer itself.
 */
export function radarHover(scene: RadarChartGeometry, x: number, y: number) {
  const index = radarHit(scene, x, y);
  if (index < 0) {
    return { index, x: 0, y: 0 };
  }
  const degrees = 90 - (360 * index) / scene.data.length;
  const anchor = point(scene.cx, scene.cy, Math.hypot(x - scene.cx, y - scene.cy), degrees);
  return { index, ...anchor };
}

/** What the tooltip says about one axis, or nothing when no axis is inspected. */
export function radarTooltip(scene: RadarChartGeometry, index: number) {
  const datum = scene.data[index];
  if (!datum) {
    return;
  }
  const { variant } = scene;
  let heading: string | undefined = datum.label;
  if (variant.hideLabel) {
    heading = undefined;
  } else if (variant.axis === 'none') {
    heading = String(index);
  }
  return {
    heading,
    line: variant.indicator === 'line',
    rows: variant.series.map((item) => ({
      key: item.key,
      label: item.label,
      color: item.color,
      value: (datum.values[item.key] ?? 0).toLocaleString('en-US'),
    })),
    dots: scene.polygons.flatMap((polygon) => {
      const spot = polygon.points[index];
      return spot ? [{ key: polygon.key, color: polygon.color, x: spot.x, y: spot.y }] : [];
    }),
  };
}

/** The spot where `recharts` puts the tooltip: beside the pointer, flipped and clamped to the plot. */
export function radarTooltipSpot(
  scene: RadarChartGeometry,
  pointer: Point,
  size: { readonly width: number; readonly height: number },
) {
  const offset = 10;
  const place = (at: number, length: number, start: number, extent: number) => {
    if (at + offset + length > start + extent) {
      return Math.max(at - length - offset, start);
    }
    return Math.max(at + offset, start);
  };
  const { bounds } = scene;
  return {
    x: place(pointer.x, size.width, bounds.x, bounds.width),
    y: place(pointer.y, size.height, bounds.y, bounds.height),
  };
}

/** A tooltip size guess for a host that cannot measure the card. */
export function radarTooltipSize(tip: NonNullable<ReturnType<typeof radarTooltip>>) {
  const label = Math.max(...tip.rows.map((row) => row.label.length));
  const value = Math.max(...tip.rows.map((row) => row.value.length));
  const row = 14 + label * 6.5 + 12 + value * 6.5;
  const heading = (tip.heading?.length ?? 0) * 6.8;
  return {
    width: Math.ceil(Math.max(row, heading) + 26),
    height:
      18 + (tip.heading === undefined ? 0 : 20) + tip.rows.length * 16 + (tip.rows.length - 1) * 4,
  };
}

/** The pointer for an arrow key on the chart, or none when the key does nothing. */
export function radarKeyStep(scene: RadarChartGeometry, index: number, key: string) {
  const count = scene.data.length;
  if (count === 0) {
    return;
  }
  let next = -1;
  if (index < 0 && key.startsWith('Arrow')) {
    next = 0;
  } else if (key === 'ArrowRight' || key === 'ArrowDown') {
    next = (index + 1) % count;
  } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
    next = (index - 1 + count) % count;
  } else if (key === 'Escape') {
    return { index: -1, x: 0, y: 0 };
  } else {
    return;
  }
  const spot = scene.polygons[0]?.points[next] ?? { x: scene.cx, y: scene.cy };
  return { index: next, x: spot.x, y: spot.y };
}

/** What a screen reader hears for one axis: the label, then each series and its value. */
export function radarSummary(scene: RadarChartGeometry, index: number) {
  const datum = scene.data[index];
  const tip = radarTooltip(scene, index);
  if (!datum || !tip) {
    return '';
  }
  return `${datum.label}: ${tip.rows.map((row) => `${row.label} ${row.value}`).join(', ')}`;
}
