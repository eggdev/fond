import * as UiAdvancedRadarChartOptions from '@repo/design-system/ui/advanced-radar-chart-options';
import type { AdvancedRadarChartOptions } from '@repo/design-system/ui/advanced-radar-chart-options';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import type { Point } from '@repo/design-system/ui/specialty-chart-shared';

/** A pointer this near a polygon's outline inspects it even when it is outside the fill. */
const outlineReach = 14;

/** The top of the scale: the peak rounded up to the next 20, so five rings fall on round values. */
const niceMax = (peak: number) => Math.max(20, Math.ceil(peak / 20) * 20);

/** Which way an axis label reads from its anchor: centered on the vertical axis, else away from the plot. */
function anchorOf(sine: number) {
  if (Math.abs(sine) < 0.2) {
    return 'middle' as const;
  }
  return sine > 0 ? ('start' as const) : ('end' as const);
}

/** Renderer-neutral geometry of the advanced radar: grid, axes, one polygon per series, and the inspection card. */
export function advancedRadarScene(options: AdvancedRadarChartOptions = {}) {
  const data = options.data ?? UiAdvancedRadarChartOptions.advancedRadarData;
  const metrics = options.metrics ?? UiAdvancedRadarChartOptions.advancedRadarMetrics;
  const size = Math.max(120, options.size ?? 320);
  const margin = SpecialtyChartShared.clamp(options.margin ?? 56, 0, size / 2 - 24);
  const levels = Math.max(1, Math.round(options.levels ?? 5));
  const radius = size / 2 - margin;
  const cx = size / 2;
  const cy = size / 2;
  const count = Math.max(1, metrics.length);
  const angle = (index: number) => (index * Math.PI * 2) / count;
  const peak = Math.max(
    1,
    ...data.flatMap((series) => metrics.map((metric) => series.values[metric.key] ?? 0)),
  );
  const domain = niceMax(peak);
  const at = (index: number, value: number): Point =>
    SpecialtyChartShared.polar(
      cx,
      cy,
      (radius * SpecialtyChartShared.clamp(value, 0, domain)) / domain,
      angle(index),
    );
  const rings = globalThis.Array.from({ length: levels }, (_, level) => {
    const fraction = (level + 1) / levels;
    return {
      level,
      value: domain * fraction,
      path: SpecialtyChartShared.polygonPath(
        metrics.map((_metric, index) =>
          SpecialtyChartShared.polar(cx, cy, radius * fraction, angle(index)),
        ),
      ),
    };
  });
  const axes = metrics.map((metric, index) => {
    const edge = SpecialtyChartShared.polar(cx, cy, radius, angle(index));
    const sine = Math.sin(angle(index));
    const label = SpecialtyChartShared.polar(cx, cy, radius + 14, angle(index));
    return {
      key: metric.key,
      text: metric.label,
      index,
      edge,
      x: label.x,
      y: label.y,
      anchor: anchorOf(sine),
    };
  });
  const series = data.map((item, index) => {
    const points = metrics.map((metric, metricIndex) =>
      at(metricIndex, item.values[metric.key] ?? 0),
    );
    const total = metrics.reduce((sum, metric) => sum + (item.values[metric.key] ?? 0), 0);
    const mean = Math.round(total / count);
    return {
      index,
      label: item.label,
      color: item.color,
      points,
      path: SpecialtyChartShared.polygonPath(points),
      mean,
      summary: `${item.label}: ${metrics.map((metric) => `${metric.label} ${item.values[metric.key] ?? 0}`).join(', ')}`,
    };
  });
  const box = { width: size, height: size };
  return {
    size,
    width: size,
    height: size,
    cx,
    cy,
    radius,
    domain,
    rings,
    axes,
    series,
    showGrid: options.showGrid ?? true,
    showLabels: options.showLabels ?? true,
    showPoints: options.showPoints ?? true,
    ariaLabel: options.ariaLabel ?? 'Radar chart',
    /** The inspection card of a series: each metric's value, beside the series' topmost vertex. */
    tooltip(index: number | null | undefined) {
      const item = index === null || index === undefined ? undefined : series[index];
      const source = item === undefined ? undefined : data[item.index];
      if (!item || !source) {
        return null;
      }
      let top: Point = { x: cx, y: size };
      for (const point of item.points) {
        top = point.y < top.y ? point : top;
      }
      return SpecialtyChartShared.placeTip(
        {
          title: item.label,
          rows: metrics.map((metric) => ({
            label: metric.label,
            value: String(source.values[metric.key] ?? 0),
            color: item.color,
          })),
        },
        top,
        box,
      );
    },
    /** The series under a point: the smallest polygon holding it, else the one whose outline is within reach. -1 for none. */
    hit(x: number, y: number) {
      const inside = series
        .filter((item) => SpecialtyChartShared.insidePolygon(item.points, x, y))
        .map((item) => ({ index: item.index, area: SpecialtyChartShared.polygonArea(item.points) }))
        .toSorted((a, b) => a.area - b.area)[0];
      if (inside) {
        return inside.index;
      }
      const near = series
        .map((item) => ({
          index: item.index,
          distance: SpecialtyChartShared.outlineDistance(item.points, x, y),
        }))
        .toSorted((a, b) => a.distance - b.distance)[0];
      return near && near.distance <= outlineReach ? near.index : -1;
    },
  };
}
