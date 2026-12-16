import * as Geometry from '@repo/design-system/ui/advanced-cartesian/geometry';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import * as AdvancedLineAnnotationGeometry from '@repo/design-system/ui/advanced-line-annotation-geometry';
import type {
  AdvancedLineAnnotationOptions,
  PatternSwatchKind,
  WeekendConfig,
} from '@repo/design-system/ui/advanced-line-annotation-options';
import * as UiAdvancedLineAnnotationOptions from '@repo/design-system/ui/advanced-line-annotation-options';

export type WeekendRange = {
  readonly start: Date;
  readonly end: Date;
};

export function computeWeekendRanges(
  start: Date,
  end: Date,
  options?: Pick<WeekendConfig, 'align' | 'weekendDays'>,
): ReadonlyArray<WeekendRange> {
  const days = new Set(options?.weekendDays ?? [0, 6]);
  const centered = options?.align === 'centered';
  const offset = centered ? 43_200_000 : 0;
  const tail = centered ? 43_200_000 : 86_400_000;
  const ranges: WeekendRange[] = [];
  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
  );
  let spanStart: Date | null = null;
  let lastMatch: Date | null = null;
  const flush = () => {
    if (spanStart && lastMatch) {
      ranges.push({
        start: new Date(spanStart.getTime() - offset),
        end: new Date(lastMatch.getTime() + tail),
      });
      spanStart = null;
      lastMatch = null;
    }
  };
  while (cursor.getTime() <= end.getTime()) {
    if (days.has(cursor.getUTCDay())) {
      spanStart ??= new Date(cursor);
      lastMatch = new Date(cursor);
    } else {
      flush();
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  flush();
  return ranges;
}

export function patternSwatchPath(kind: PatternSwatchKind, w: number, h: number): string {
  if (kind === 'lines') {
    return AdvancedLineAnnotationGeometry.diagonalHatchPath(0, 0, w, h, 8);
  }
  const cmds: string[] = [];
  if (kind === 'circles') {
    for (let y = 6; y < h; y += 12) {
      for (let x = 6; x < w; x += 12) {
        cmds.push(`M${x - 2},${y} a2,2 0 1,0 4,0 a2,2 0 1,0 -4,0`);
      }
    }
  } else if (kind === 'waves') {
    for (let y = 8; y < h; y += 12) {
      let row = `M0,${y}`;
      for (let x = 0; x < w; x += 12) {
        row += ' q3,-4 6,0 t6,0';
      }
      cmds.push(row);
    }
  } else if (kind === 'hexagons') {
    for (let y = 8; y < h; y += 14) {
      for (let x = 8; x < w; x += 14) {
        cmds.push(
          `M${x - 4},${y} L${x - 2},${y - 3.5} L${x + 2},${y - 3.5} L${x + 4},${y} L${x + 2},${y + 3.5} L${x - 2},${y + 3.5} Z`,
        );
      }
    }
  } else {
    for (let y = 0; y < h; y += 10) {
      for (let x = 0; x < w; x += 10) {
        cmds.push(`M${x},${y} L${x + 10},${y + 10} M${x + 10},${y} L${x},${y + 10}`);
      }
    }
  }
  return cmds.join(' ');
}

export function buildLoadingWavePath(width: number, height: number): string {
  return Geometry.seriesLinePath(
    'line',
    globalThis.Array.from({ length: 16 }, (_, i) => ({
      x: (i / 15) * width,
      y: height * (0.55 - Math.sin(i * 0.65) * 0.22 - (i / 15) * 0.12),
    })),
  );
}

function buildWeekendBands(
  options: AdvancedLineAnnotationOptions,
  minMs: number,
  maxMs: number,
  msSpan: number,
  dataWidth: number,
) {
  if (!options.weekends || options.data.length <= 1) {
    return [];
  }
  return computeWeekendRanges(new Date(minMs), new Date(maxMs), options.weekends).map((r, i) => {
    const x1 = Math.max(0, ((r.start.getTime() - minMs) / msSpan) * dataWidth);
    const x2 = Math.min(dataWidth, ((r.end.getTime() - minMs) / msSpan) * dataWidth);
    return {
      key: `wk-${i}`,
      x: x1,
      width: Math.max(2, x2 - x1),
      color: options.weekends?.color ?? UiAdvancedLineAnnotationOptions.chartPalette.primary,
      fillType: options.weekends?.fillType ?? ('gradient' as const),
    };
  });
}

export function buildAnnotationScene(
  options: AdvancedLineAnnotationOptions,
  width: number,
  height: number,
) {
  const { data } = options;
  const n = data.length;
  const margin = {
    top: (options.milestones?.length ?? 0) > 0 ? 56 : 24,
    right: 20,
    bottom: 34,
    left: options.showYAxis === false ? 16 : 44,
  };
  const innerWidth = Math.max(1, width - margin.left - margin.right);
  const innerHeight = Math.max(1, height - margin.top - margin.bottom);
  const totalSlots = Math.max(1, n - 1 + (options.projection?.horizonPoints ?? 0));

  const [yMin, yMax] = Scales.niceDomain(
    Scales.timeSeriesYDomain(AdvancedLineAnnotationGeometry.collectValues(options)),
    4,
  );
  const ySpan = yMax - yMin || 1;
  const yOf = (v: number) => innerHeight - ((v - yMin) / ySpan) * innerHeight;
  const xOf = (idx: number) => (n <= 1 ? innerWidth / 2 : (idx / totalSlots) * innerWidth);

  const xs = data.map((_, i) => xOf(i));
  const labels = data.map((row) => AdvancedLineAnnotationGeometry.shortDateLabel(row.date));
  const fullDates = data.map((row) => AdvancedLineAnnotationGeometry.fullDateLabel(row.date));
  const yTicks = Scales.linearTicks([yMin, yMax], 4).map((value) => ({
    value,
    y: yOf(value),
    label: AdvancedLineAnnotationGeometry.compactTick(value),
  }));
  const xTicks = AdvancedLineAnnotationGeometry.buildXTicks(xs, labels, innerWidth);

  const datesMs = data.map((d) => Scales.dateValue(d.date)?.getTime() ?? 0);
  const minMs = datesMs[0] ?? 0;
  const maxMs = datesMs.at(-1) ?? 1;
  const msSpan = Math.max(1, maxMs - minMs);
  const dataWidth = n > 1 ? (xs[n - 1] ?? innerWidth) : innerWidth;
  const xOfDate = (iso: string) =>
    Math.max(
      0,
      Math.min(
        dataWidth,
        (((Scales.dateValue(iso)?.getTime() ?? minMs) - minMs) / msSpan) * dataWidth,
      ),
    );

  const series = options.series.map((s) => {
    const pts = data.map((row, i) => ({ x: xs[i] ?? 0, y: yOf(row.values[s.key] ?? 0) }));
    const kind = s.kind ?? 'line';
    return {
      key: s.key,
      label: s.label,
      color: s.color,
      kind,
      line: Geometry.seriesLinePath(kind, pts),
      area: kind === 'area' ? Geometry.seriesAreaPath(pts, innerHeight) : '',
      points: pts,
      showMarkers: s.showMarkers === true,
      markerRadius: s.markerRadius ?? 3.5,
      markerStrokeWidth: s.markerStrokeWidth ?? 1.5,
      patternFill: s.patternFill,
      hatchPath: s.patternFill
        ? AdvancedLineAnnotationGeometry.diagonalHatchPath(
            0,
            innerHeight * 0.25,
            dataWidth,
            innerHeight * 0.75,
            10,
          )
        : '',
      fillOpacity: s.fillOpacity ?? 0.25,
    };
  });
  const deadlines = (options.deadlines ?? []).map((d, i) => ({
    key: `dl-${i}`,
    x1: xOfDate(d.date),
    x2: d.endDate ? xOfDate(d.endDate) : null,
    label: d.label,
    labelPosition: d.labelPosition ?? ('top' as const),
    color: d.color ?? UiAdvancedLineAnnotationOptions.chartPalette.accent,
    fillType: d.fillType ?? ('solid' as const),
    dashed: d.dashed !== false,
  }));
  const referenceAreas = (options.referenceAreas ?? []).map((area, i) => {
    const yTop = Math.min(yOf(area.y1), yOf(area.y2));
    const yBot = Math.max(yOf(area.y1), yOf(area.y2));
    const h = Math.max(1, yBot - yTop);
    return {
      key: `ref-${i}`,
      yTop,
      height: h,
      color: area.color ?? UiAdvancedLineAnnotationOptions.chartPalette.secondary,
      pattern: area.pattern ?? ('solid' as const),
      hatchPath:
        area.pattern === 'diagonal'
          ? AdvancedLineAnnotationGeometry.diagonalHatchPath(0, yTop, innerWidth, h, 8)
          : '',
      showMarkers: area.showMarkers === true,
      labels: [
        { y: yTop, text: AdvancedLineAnnotationGeometry.compactTick(Math.max(area.y1, area.y2)) },
        { y: yBot, text: AdvancedLineAnnotationGeometry.compactTick(Math.min(area.y1, area.y2)) },
      ],
    };
  });
  const trendLines = (options.trendLines ?? []).map((tl, i) => {
    const { slope, intercept } = AdvancedLineAnnotationGeometry.linearRegression(
      data.map((row) => row.values[tl.seriesKey] ?? 0),
    );
    return {
      key: `tl-${i}`,
      x1: xs[0] ?? 0,
      y1: yOf(intercept),
      x2: xs.at(-1) ?? innerWidth,
      y2: yOf(intercept + slope * Math.max(0, n - 1)),
      color: tl.color,
      gradientEnd: tl.gradientEnd,
      strokeWidth: tl.strokeWidth ?? 2,
      dashed: tl.dashed !== false,
    };
  });

  return {
    width,
    height,
    margin,
    innerWidth,
    innerHeight,
    xs,
    labels,
    fullDates,
    yTicks,
    xTicks,
    highlightYs: (options.highlightYValues ?? []).map((value) => ({ value, y: yOf(value) })),
    series,
    deadlines,
    referenceAreas,
    weekendBands: buildWeekendBands(options, minMs, maxMs, msSpan, dataWidth),
    projection: AdvancedLineAnnotationGeometry.buildProjection(options, xOf, yOf),
    trendLines,
    profitLoss: AdvancedLineAnnotationGeometry.buildProfitLossScene(options, data, xs, yOf),
    milestones: AdvancedLineAnnotationGeometry.buildMilestones(options, xOfDate),
    segment: AdvancedLineAnnotationGeometry.buildSegment(options, xs, innerWidth),
    columns: AdvancedLineAnnotationGeometry.buildColumns(xs, dataWidth),
  };
}

export type AnnotationScene = ReturnType<typeof buildAnnotationScene>;

export function buildAnnotationHover(
  options: AdvancedLineAnnotationOptions,
  scene: AnnotationScene,
  index: number,
) {
  const row = options.data[index];
  if (!row || index < 0 || index >= scene.xs.length) {
    return null;
  }
  return {
    index,
    x: scene.xs[index] ?? 0,
    dateLabel: scene.fullDates[index] ?? row.date,
    items: scene.series.map((s) => {
      const value = row.values[s.key] ?? 0;
      return {
        key: s.key,
        label: s.label,
        value,
        formatted: AdvancedLineAnnotationGeometry.formatMetric(value),
        color: s.color,
        y: s.points[index]?.y ?? 0,
      };
    }),
    milestones: (options.milestones ?? [])
      .filter((m) => m.date === row.date)
      .map((m) => ({ title: m.title, description: m.description })),
  };
}

export type AnnotationHover = NonNullable<ReturnType<typeof buildAnnotationHover>>;

export function annotationIndexAt(scene: AnnotationScene, x: number, y: number): number {
  if (x < 0 || x > scene.innerWidth || y < 0 || y > scene.innerHeight || scene.xs.length === 0) {
    return -1;
  }
  let best = 0;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < scene.xs.length; i++) {
    const d = Math.abs((scene.xs[i] ?? 0) - x);
    if (d < dist) {
      dist = d;
      best = i;
    }
  }
  return best;
}

export const annotationSummary = (hover: AnnotationHover): string =>
  `${hover.dateLabel}: ${hover.items.map((i) => `${i.label} ${i.formatted}`).join(', ')}`;
