import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Geometry from '@repo/design-system/ui/advanced-cartesian/geometry';
import type { Point } from '@repo/design-system/ui/advanced-cartesian/geometry';
import type {
  AdvancedLineOverlayBackdrop,
  AdvancedLineOverlayBand,
  AdvancedLineOverlayBrushWindow,
  AdvancedLineOverlayChartOptions,
  AdvancedLineOverlaySeries,
} from '@repo/design-system/ui/advanced-line-overlay-options';
import { area as d3Area, curveNatural, line as d3Line } from 'd3-shape';

type OverlayValueLabel = {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly opacity: number;
  readonly color: string;
};
export type OverlaySeriesGeometry = {
  readonly spec: AdvancedLineOverlaySeries;
  readonly points: ReadonlyArray<Point>;
  readonly values: ReadonlyArray<number | null>;
  readonly solidLine: string;
  readonly dashedLine: string;
  readonly area: string;
  readonly valueLabels: ReadonlyArray<OverlayValueLabel>;
};
export type OverlayBandGeometry = {
  readonly label: string;
  readonly color: string;
  readonly fillType: 'solid' | 'gradient';
  readonly fillOpacity: number;
  readonly fadeEdges: 'none' | 'right' | 'both';
  readonly areaPath: string;
  readonly upperPath: string;
  readonly upperDash: ReadonlyArray<number> | undefined;
  readonly upperValues: ReadonlyArray<number | null>;
  readonly lowerValues: ReadonlyArray<number | null>;
};
export type OverlayBackdropGeometry = {
  readonly side: 'above' | 'below';
  readonly style: 'radial' | 'tint';
  readonly color: string;
  readonly opacity: number;
  readonly path: string;
};
export type OverlayBackgroundGeometry = {
  readonly pattern: 'grid' | 'dots';
  readonly fadeVertical: boolean;
  readonly opacity: number;
  readonly path: string;
};
export type OverlayBrushGeometry = {
  readonly x0: number;
  readonly x1: number;
  readonly width: number;
  readonly pattern: 'solid' | 'diagonal';
  readonly color: string;
  readonly opacity: number;
  readonly hatchPath: string;
  readonly startLabel: string;
  readonly endLabel: string;
};

export type Row = Readonly<globalThis.Record<string, unknown>>;

const numeric = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export const formatHoverNum = (n: number) =>
  Number.isInteger(n) ? Format.groupedInteger(n) : n.toFixed(1);

function labelOpacity(fade: boolean | undefined, index: number, length: number): number {
  if (!fade) {
    return 1;
  }
  const edgeDist = Math.min(index, length - 1 - index);
  if (edgeDist === 0) {
    return 0.35;
  }
  return edgeDist === 1 ? 0.7 : 1;
}

function buildValueLabels(
  spec: AdvancedLineOverlaySeries,
  points: ReadonlyArray<Point>,
  values: ReadonlyArray<number | null>,
  innerWidth: number,
): ReadonlyArray<OverlayValueLabel> {
  if (!spec.showValue || points.length === 0) {
    return [];
  }
  const minCount = spec.valueLabelMinCount ?? 3;
  const maxCount = spec.valueLabelMaxCount ?? Math.max(minCount, Math.floor(innerWidth / 56));
  const step = Math.max(
    1,
    Math.ceil(
      (points.length - 1) / Math.max(1, Math.max(minCount, Math.min(maxCount, points.length)) - 1),
    ),
  );
  const compact = spec.valueLabelFormat === 'compact';
  const result: OverlayValueLabel[] = [];
  for (let i = 0; i < points.length; i += step) {
    const point = points[i];
    const value = values[i];
    if (!point || value === null || value === undefined) {
      continue;
    }
    result.push({
      index: i,
      x: point.x,
      y: Math.max(10, point.y - 8),
      text:
        compact && value >= 1000 ? `${(value / 1000).toFixed(1)}k` : Format.groupedInteger(value),
      opacity: labelOpacity(spec.fadeValueLabels, i, points.length),
      color: spec.color,
    });
  }
  return result;
}

export function buildBackgroundPath(
  pattern: 'grid' | 'dots',
  width: number,
  height: number,
  scale: number,
) {
  const step = Math.max(10, Math.round(16 * scale));
  const parts: string[] = [];
  if (pattern === 'grid') {
    for (let x = 0; x <= width; x += step) {
      parts.push(`M${x},0 V${height}`);
    }
    for (let y = 0; y <= height; y += step) {
      parts.push(`M0,${y} H${width}`);
    }
    return parts.join(' ');
  }
  const r = Math.max(1, Math.round(1.2 * scale * 10) / 10);
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      parts.push(`M${x - r},${y} a${r},${r} 0 1,0 ${r * 2},0 a${r},${r} 0 1,0 ${-r * 2},0`);
    }
  }
  return parts.join(' ');
}

function buildDiagonalHatch(x0: number, x1: number, height: number): string {
  const parts: string[] = [];
  for (let start = x0 - height; start < x1; start += 8) {
    const sx = Math.max(x0, start);
    const sy = sx > start ? sx - start : 0;
    const ex = Math.min(x1, start + height);
    if (ex > sx) {
      parts.push(`M${sx.toFixed(1)},${sy.toFixed(1)} L${ex.toFixed(1)},${(ex - start).toFixed(1)}`);
    }
  }
  return parts.join(' ');
}

export function collectValues(rows: ReadonlyArray<Row>, options: AdvancedLineOverlayChartOptions) {
  const out: number[] = [];
  for (const row of rows) {
    for (const s of options.series) {
      const v = numeric(row[s.key]);
      if (v !== null) {
        out.push(v);
      }
    }
    if (options.band) {
      const u = numeric(row[options.band.upperKey]);
      const l = numeric(row[options.band.lowerKey]);
      if (u !== null) {
        out.push(u);
      }
      if (l !== null) {
        out.push(l);
      }
    }
  }
  return out;
}

export function buildSeriesList(
  rows: ReadonlyArray<Row>,
  xs: ReadonlyArray<number>,
  options: AdvancedLineOverlayChartOptions,
  yOf: (v: number) => number,
  innerWidth: number,
  innerHeight: number,
): ReadonlyArray<OverlaySeriesGeometry> {
  return options.series.map((spec) => {
    const values = rows.map((row) => numeric(row[spec.key]));
    const points: Point[] = [];
    for (let i = 0; i < rows.length; i++) {
      const v = values[i];
      if (v !== null && v !== undefined) {
        points.push({ x: xs[i] ?? 0, y: yOf(v) });
      }
    }
    let solidLine = '';
    let dashedLine = '';
    if (spec.dashFromIndex !== undefined && points.length > 1) {
      const split = Math.max(0, Math.min(points.length - 1, spec.dashFromIndex));
      const segments = Geometry.seriesSegments(options.kind, points);
      solidLine = Geometry.seriesSpanPath(points, segments, 0, split);
      dashedLine = Geometry.seriesSpanPath(points, segments, split, points.length - 1);
    } else {
      solidLine = Geometry.seriesLinePath(options.kind, points);
    }
    const area = options.kind === 'area' ? Geometry.seriesAreaPath(points, innerHeight) : '';
    return {
      spec,
      points,
      values,
      solidLine,
      dashedLine,
      area,
      valueLabels: buildValueLabels(spec, points, values, innerWidth),
    };
  });
}

export function buildBand(
  spec: AdvancedLineOverlayBand | undefined,
  rows: ReadonlyArray<Row>,
  xs: ReadonlyArray<number>,
  yOf: (v: number) => number,
  fallbackColor: string,
): OverlayBandGeometry | null {
  if (!spec) {
    return null;
  }
  const upperValues = rows.map((row) => numeric(row[spec.upperKey]));
  const lowerValues = rows.map((row) => numeric(row[spec.lowerKey]));
  type BandRow = { readonly x: number; readonly u: number | null; readonly l: number | null };
  const bandRows: BandRow[] = rows.map((_, i) => ({
    x: xs[i] ?? 0,
    u: upperValues[i] ?? null,
    l: lowerValues[i] ?? null,
  }));
  const areaPath =
    d3Area<BandRow>()
      .defined((r) => r.u !== null && r.l !== null)
      .x((r) => r.x)
      .y0((r) => yOf(r.l ?? 0))
      .y1((r) => yOf(r.u ?? 0))
      .curve(curveNatural)(bandRows) ?? '';
  const upperPath =
    d3Line<BandRow>()
      .defined((r) => r.u !== null)
      .x((r) => r.x)
      .y((r) => yOf(r.u ?? 0))
      .curve(curveNatural)(bandRows) ?? '';
  return {
    label: spec.label ?? 'Range',
    color: spec.color ?? fallbackColor,
    fillType: spec.fillType ?? 'solid',
    fillOpacity: spec.fillOpacity ?? 0.22,
    fadeEdges: spec.fadeEdges ?? 'none',
    areaPath,
    upperPath,
    upperDash: spec.upperDash,
    upperValues,
    lowerValues,
  };
}

export function buildBackdrop(
  spec: AdvancedLineOverlayBackdrop | undefined,
  series: ReadonlyArray<OverlaySeriesGeometry>,
  innerHeight: number,
): OverlayBackdropGeometry | null {
  if (!spec) {
    return null;
  }
  const target = series.find((s) => s.spec.key === spec.dataKey) ?? series[0];
  if (!target || target.points.length === 0) {
    return null;
  }
  const boundary = spec.side === 'above' ? 0 : innerHeight;
  const path =
    d3Area<Point>()
      .x((p) => p.x)
      .y0(boundary)
      .y1((p) => p.y)
      .curve(curveNatural)(target.points) ?? '';
  return {
    side: spec.side,
    style: spec.style,
    color: spec.color ?? target.spec.color,
    opacity: spec.opacity ?? 0.28,
    path,
  };
}

export function buildBrush(
  spec: AdvancedLineOverlayBrushWindow | undefined,
  xs: ReadonlyArray<number>,
  labels: ReadonlyArray<string>,
  innerWidth: number,
  innerHeight: number,
): OverlayBrushGeometry | null {
  if (!spec || xs.length <= 1) {
    return null;
  }
  const sIdx = Math.max(0, Math.min(xs.length - 2, spec.startIndex));
  const eIdx = Math.max(sIdx + 1, Math.min(xs.length - 1, spec.endIndex));
  const x0 = xs[sIdx] ?? 0;
  const x1 = xs[eIdx] ?? innerWidth;
  const pattern = spec.pattern ?? 'solid';
  return {
    x0,
    x1,
    width: Math.max(8, x1 - x0),
    pattern,
    color: spec.color ?? '#5e6ad2',
    opacity: spec.opacity ?? 0.24,
    hatchPath: pattern === 'diagonal' ? buildDiagonalHatch(x0, x1, innerHeight) : '',
    startLabel: labels[sIdx] ?? '',
    endLabel: labels[eIdx] ?? '',
  };
}
