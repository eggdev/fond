import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Geometry from '@repo/design-system/ui/advanced-cartesian/geometry';
import type { Point } from '@repo/design-system/ui/advanced-cartesian/geometry';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import * as AdvancedLineOverlayGeometry from '@repo/design-system/ui/advanced-line-overlay-geometry';
import type {
  OverlayBackdropGeometry,
  OverlayBackgroundGeometry,
  OverlayBandGeometry,
  OverlayBrushGeometry,
  OverlaySeriesGeometry,
} from '@repo/design-system/ui/advanced-line-overlay-geometry';
import type { AdvancedLineOverlayChartOptions } from '@repo/design-system/ui/advanced-line-overlay-options';

const overlayMargin = { top: 24, right: 24, bottom: 32, left: 44 } as const;
const overlayCompactMargin = { top: 8, right: 20, bottom: 8, left: 20 } as const;

export type OverlayScene = {
  readonly kind: 'line' | 'area';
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
  readonly showGrid: boolean;
  readonly showYAxis: boolean;
  readonly showXAxis: boolean;
  readonly xs: ReadonlyArray<number>;
  readonly labels: ReadonlyArray<string>;
  readonly fullLabels: ReadonlyArray<string>;
  readonly xTicks: ReadonlyArray<{
    readonly index: number;
    readonly x: number;
    readonly label: string;
  }>;
  readonly yTicks: ReadonlyArray<{
    readonly value: number;
    readonly y: number;
    readonly label: string;
  }>;
  readonly series: ReadonlyArray<OverlaySeriesGeometry>;
  readonly band: OverlayBandGeometry | null;
  readonly backdrop: OverlayBackdropGeometry | null;
  readonly background: OverlayBackgroundGeometry | null;
  readonly brush: OverlayBrushGeometry | null;
};
export type OverlayHover = {
  readonly index: number;
  readonly x: number;
  readonly title: string;
  readonly dots: ReadonlyArray<{
    readonly key: string;
    readonly color: string;
    readonly y: number;
  }>;
  readonly rows: ReadonlyArray<{
    readonly key: string;
    readonly label: string;
    readonly color: string;
    readonly value: string;
  }>;
  readonly summary: string;
};

export function buildOverlayScene(
  options: AdvancedLineOverlayChartOptions,
  rawWidth: number,
  rawHeight: number,
): OverlayScene {
  const showXAxis = options.showXAxis ?? true;
  const showYAxis = options.showYAxis ?? true;
  const showGrid = options.showGrid ?? true;
  const margin =
    !showXAxis && !showYAxis
      ? overlayCompactMargin
      : {
          top: overlayMargin.top,
          right: overlayMargin.right,
          bottom: showXAxis ? overlayMargin.bottom : 12,
          left: showYAxis ? overlayMargin.left : 16,
        };
  const width = Math.max(160, rawWidth || 480);
  const height = Math.max(64, rawHeight || 220);
  const innerWidth = Math.max(40, width - margin.left - margin.right);
  const innerHeight = Math.max(24, height - margin.top - margin.bottom);

  const start = Math.max(0, options.rangeStart ?? 0);
  const end = Math.min(options.data.length - 1, options.rangeEnd ?? options.data.length - 1);
  const rows = options.data.slice(start, Math.max(start + 1, end + 1));
  const count = rows.length;
  const xs = rows.map((_, i) => (count <= 1 ? 0 : (i / (count - 1)) * innerWidth));
  const labels = rows.map((row, i) => {
    const d = Scales.dateValue(row['date']);
    return d ? Format.shortDate(d) : String(i + 1);
  });
  const fullLabels = rows.map((row, i) => {
    const d = Scales.dateValue(row['date']);
    return d ? Format.weekdayDate(d) : `Point ${i + 1}`;
  });

  const [yMin, yMax] = Scales.niceDomain(
    Scales.timeSeriesYDomain(AdvancedLineOverlayGeometry.collectValues(rows, options)),
    4,
  );
  const ySpan = yMax - yMin || 1;
  const yOf = (v: number) => innerHeight - ((v - yMin) / ySpan) * innerHeight;
  const yTicks = Scales.linearTicks([yMin, yMax], 4).map((v) => ({
    value: v,
    y: yOf(v),
    label: Format.axisValue(v),
  }));

  const xTickCount = Math.min(count, Math.max(2, Math.floor(innerWidth / 90)));
  const xIndices = new Set<number>([0, Math.max(0, count - 1)]);
  for (let i = 1; i < xTickCount - 1; i++) {
    xIndices.add(Math.round((i / (xTickCount - 1)) * (count - 1)));
  }
  const xTicks = [...xIndices]
    .toSorted((a, b) => a - b)
    .map((index) => ({ index, x: xs[index] ?? 0, label: labels[index] ?? '' }));

  const series = AdvancedLineOverlayGeometry.buildSeriesList(
    rows,
    xs,
    options,
    yOf,
    innerWidth,
    innerHeight,
  );
  const band = AdvancedLineOverlayGeometry.buildBand(
    options.band,
    rows,
    xs,
    yOf,
    options.series[0]?.color ?? '#5e6ad2',
  );
  const backdrop = AdvancedLineOverlayGeometry.buildBackdrop(options.backdrop, series, innerHeight);
  const background = options.background
    ? {
        pattern: options.background.pattern,
        fadeVertical: options.background.fadeVertical ?? true,
        opacity: options.background.opacity ?? 0.5,
        path: AdvancedLineOverlayGeometry.buildBackgroundPath(
          options.background.pattern,
          innerWidth,
          innerHeight,
          options.background.scale ?? 1,
        ),
      }
    : null;
  const brush = AdvancedLineOverlayGeometry.buildBrush(
    options.brush,
    xs,
    labels,
    innerWidth,
    innerHeight,
  );

  return {
    kind: options.kind,
    width,
    height,
    margin,
    innerWidth,
    innerHeight,
    showGrid,
    showYAxis,
    showXAxis,
    xs,
    labels,
    fullLabels,
    xTicks,
    yTicks,
    series,
    band,
    backdrop,
    background,
    brush,
  };
}

export function overlayIndexAt(scene: OverlayScene, plotX: number): number {
  if (plotX < 0 || plotX > scene.innerWidth || scene.xs.length === 0) {
    return -1;
  }
  let best = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < scene.xs.length; i++) {
    const dist = Math.abs((scene.xs[i] ?? 0) - plotX);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

export function buildOverlayHover(scene: OverlayScene, index: number): OverlayHover | null {
  if (index < 0 || index >= scene.xs.length) {
    return null;
  }
  const x = scene.xs[index] ?? 0;
  const title = scene.fullLabels[index] ?? '';
  const dots: { readonly key: string; readonly color: string; readonly y: number }[] = [];
  const rows: {
    readonly key: string;
    readonly label: string;
    readonly color: string;
    readonly value: string;
  }[] = [];
  for (const s of scene.series) {
    const v = s.values[index];
    if (v === null || v === undefined) {
      continue;
    }
    const point = s.points[index];
    if (point) {
      dots.push({ key: s.spec.key, color: s.spec.color, y: point.y });
    }
    rows.push({
      key: s.spec.key,
      label: s.spec.label ?? s.spec.key,
      color: s.spec.color,
      value: AdvancedLineOverlayGeometry.formatHoverNum(v),
    });
  }
  if (scene.band) {
    const u = scene.band.upperValues[index];
    const l = scene.band.lowerValues[index];
    if (u !== null && u !== undefined && l !== null && l !== undefined) {
      rows.push({
        key: 'band',
        label: scene.band.label,
        color: scene.band.color,
        value: `${AdvancedLineOverlayGeometry.formatHoverNum(l)} – ${AdvancedLineOverlayGeometry.formatHoverNum(u)}`,
      });
    }
  }
  return {
    index,
    x,
    title,
    dots,
    rows,
    summary: `${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`,
  };
}

export function buildLoadingSkeleton(width: number, height: number) {
  const w = Math.max(160, width || 480);
  const h = Math.max(80, height || 200);
  const padX = 24;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const pts: Point[] = globalThis.Array.from({ length: 16 }, (_, i) => ({
    x: padX + (i / 15) * innerW,
    y: padY + innerH * (0.55 - Math.sin(i * 0.55) * 0.22 - (i / 15) * 0.14),
  }));
  return {
    width: w,
    height: h,
    line: Geometry.seriesLinePath('area', pts),
    area: Geometry.seriesAreaPath(pts, padY + innerH),
    grid: [0.25, 0.5, 0.75, 1]
      .map((f) => `M${padX},${padY + innerH * f} H${padX + innerW}`)
      .join(' '),
  };
}
