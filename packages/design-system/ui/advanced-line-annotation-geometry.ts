import * as Geometry from '@repo/design-system/ui/advanced-cartesian/geometry';
import type { Point } from '@repo/design-system/ui/advanced-cartesian/geometry';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import type {
  AdvancedLineAnnotationOptions,
  AnnotationPoint,
} from '@repo/design-system/ui/advanced-line-annotation-options';
import * as UiAdvancedLineAnnotationOptions from '@repo/design-system/ui/advanced-line-annotation-options';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const shortDateLabel = (iso: string): string => {
  const d = Scales.dateValue(iso);
  return d ? `${MONTHS[d.getUTCMonth()] ?? 'Jan'} ${d.getUTCDate()}` : iso;
};

export const fullDateLabel = (iso: string): string => {
  const d = Scales.dateValue(iso);
  return d
    ? `${DAYS[d.getUTCDay()] ?? ''}, ${MONTHS[d.getUTCMonth()] ?? ''} ${d.getUTCDate()}`
    : iso;
};

export const compactTick = (value: number): string => {
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : Number(k.toFixed(1))}k`;
  }
  return String(Math.round(value));
};

export const formatMetric = (value: number): string => Math.round(value).toLocaleString('en-US');

export function diagonalHatchPath(x: number, y: number, w: number, h: number, step = 8): string {
  if (w <= 0 || h <= 0) {
    return '';
  }
  const cmds: string[] = [];
  for (let d = -h; d <= w; d += step) {
    const x1 = Math.max(0, d);
    const y1 = Math.max(0, -d);
    const x2 = Math.min(w, d + h);
    const y2 = Math.min(h, h - (d + h - x2));
    if (x2 > x1 || y2 > y1) {
      cmds.push(
        `M${(x + x1).toFixed(1)},${(y + y1).toFixed(1)} L${(x + x2).toFixed(1)},${(y + y2).toFixed(1)}`,
      );
    }
  }
  return cmds.join(' ');
}

function splitProfitLoss(points: ReadonlyArray<Point>, zeroY: number) {
  const profit: string[] = [];
  const loss: string[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) {
      continue;
    }
    const aPos = a.y <= zeroY;
    const bPos = b.y <= zeroY;
    if (aPos && bPos) {
      profit.push(`M${a.x.toFixed(1)},${a.y.toFixed(1)} L${b.x.toFixed(1)},${b.y.toFixed(1)}`);
    } else if (!aPos && !bPos) {
      loss.push(`M${a.x.toFixed(1)},${a.y.toFixed(1)} L${b.x.toFixed(1)},${b.y.toFixed(1)}`);
    } else {
      const cx = a.x + (b.x - a.x) * ((zeroY - a.y) / (b.y - a.y));
      (aPos ? profit : loss).push(
        `M${a.x.toFixed(1)},${a.y.toFixed(1)} L${cx.toFixed(1)},${zeroY.toFixed(1)}`,
      );
      (aPos ? loss : profit).push(
        `M${cx.toFixed(1)},${zeroY.toFixed(1)} L${b.x.toFixed(1)},${b.y.toFixed(1)}`,
      );
    }
  }
  return { profitPath: profit.join(' '), lossPath: loss.join(' ') };
}

export function linearRegression(values: ReadonlyArray<number>) {
  const n = values.length;
  if (n < 2) {
    return { slope: 0, intercept: values[0] ?? 0 };
  }
  const sums = { sx: 0, sy: 0, sxx: 0, sxy: 0 };
  for (let i = 0; i < n; i++) {
    const y = values[i] ?? 0;
    sums.sx += i;
    sums.sy += y;
    sums.sxx += i * i;
    sums.sxy += i * y;
  }
  const slope = (n * sums.sxy - sums.sx * sums.sy) / (n * sums.sxx - sums.sx * sums.sx || 1);
  return { slope, intercept: (sums.sy - slope * sums.sx) / n };
}

export function collectValues(options: AdvancedLineAnnotationOptions): ReadonlyArray<number> {
  const values: number[] = [
    ...(options.highlightYValues ?? []),
    ...(options.projection?.endValue === undefined ? [] : [options.projection.endValue]),
    ...(options.referenceAreas ?? []).flatMap((a) => [a.y1, a.y2]),
  ];
  for (const row of options.data) {
    for (const s of options.series) {
      const v = row.values[s.key];
      if (v !== undefined) {
        values.push(v);
      }
    }
  }
  return values;
}

export function buildProjection(
  options: AdvancedLineAnnotationOptions,
  xOf: (idx: number) => number,
  yOf: (v: number) => number,
) {
  const p = options.projection;
  const n = options.data.length;
  if (!p || n <= 1) {
    return null;
  }
  const vals = options.data.map((row) => row.values[p.seriesKey] ?? 0);
  const lastVal = vals.at(-1) ?? 0;
  const { slope } = linearRegression(vals);
  const targetVal =
    p.mode === 'target' && p.endValue !== undefined
      ? p.endValue
      : lastVal + slope * p.horizonPoints;
  const pts = globalThis.Array.from({ length: p.horizonPoints + 1 }, (_, step) => {
    const t = step / p.horizonPoints;
    const eased = p.curveKind === 'bezier' ? t * t * (3 - 2 * t) : t;
    return { x: xOf(n - 1 + step), y: yOf(lastVal + (targetVal - lastVal) * eased) };
  });
  return {
    line: Geometry.seriesLinePath('line', pts),
    endPoint: pts.at(-1) ?? { x: 0, y: 0 },
    color: p.color ?? UiAdvancedLineAnnotationOptions.chartPalette.primary,
    endMarkerColor: p.endMarkerColor ?? UiAdvancedLineAnnotationOptions.chartPalette.accent,
    dashed: p.dashed !== false,
  };
}

export function buildMilestones(
  options: AdvancedLineAnnotationOptions,
  xOfDate: (iso: string) => number,
) {
  const grouped = new Map<
    string,
    { icon: string; title: string; description?: string | undefined; color: string }[]
  >();
  for (const m of options.milestones ?? []) {
    const list = grouped.get(m.date) ?? [];
    list.push({
      icon: m.icon,
      title: m.title,
      description: m.description,
      color: m.color ?? UiAdvancedLineAnnotationOptions.chartPalette.primary,
    });
    grouped.set(m.date, list);
  }
  return [...grouped.entries()].map(([date, items], i) => ({
    key: `ms-${i}`,
    x: xOfDate(date),
    dateLabel: shortDateLabel(date),
    items,
  }));
}

export function buildColumns(xs: ReadonlyArray<number>, dataWidth: number) {
  return xs.map((x, index) => {
    const start = index > 0 ? ((xs[index - 1] ?? x) + x) / 2 : 0;
    const end = index < xs.length - 1 ? (x + (xs[index + 1] ?? x)) / 2 : dataWidth;
    return { index, x: start, width: Math.max(1, end - start) };
  });
}

export function buildXTicks(
  xs: ReadonlyArray<number>,
  labels: ReadonlyArray<string>,
  innerWidth: number,
) {
  const n = xs.length;
  const step = Math.max(1, Math.floor(Math.max(1, n - 1) / 4));
  const ticks: { readonly index: number; readonly x: number; readonly label: string }[] = [];
  for (let i = 0; i < n; i += step) {
    ticks.push({ index: i, x: xs[i] ?? 0, label: labels[i] ?? '' });
  }
  if (n > 1 && ticks.at(-1)?.index !== n - 1) {
    ticks.push({ index: n - 1, x: xs[n - 1] ?? innerWidth, label: labels[n - 1] ?? '' });
  }
  return ticks;
}

export function buildProfitLossScene(
  options: AdvancedLineAnnotationOptions,
  data: ReadonlyArray<AnnotationPoint>,
  xs: ReadonlyArray<number>,
  yOf: (v: number) => number,
) {
  const pl = options.profitLoss;
  if (!pl) {
    return null;
  }
  const zeroY = yOf(0);
  const pts = data.map((row, i) => ({ x: xs[i] ?? 0, y: yOf(row.values[pl.seriesKey] ?? 0) }));
  return {
    ...splitProfitLoss(pts, zeroY),
    zeroY,
    profitColor: pl.profitColor ?? UiAdvancedLineAnnotationOptions.chartPalette.profit,
    lossColor: pl.lossColor ?? UiAdvancedLineAnnotationOptions.chartPalette.loss,
    highlightSide: pl.highlightSide ?? null,
  };
}

export function buildSegment(
  options: AdvancedLineAnnotationOptions,
  xs: ReadonlyArray<number>,
  innerWidth: number,
) {
  const seg = options.segment;
  const n = options.data.length;
  if (!seg || n <= 1) {
    return null;
  }
  return {
    x1: xs[Math.max(0, Math.min(n - 1, seg.fromIndex))] ?? 0,
    x2: xs[Math.max(0, Math.min(n - 1, seg.toIndex))] ?? innerWidth,
    color: seg.color ?? UiAdvancedLineAnnotationOptions.chartPalette.primary,
    label: seg.label,
  };
}
