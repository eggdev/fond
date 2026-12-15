import * as ChartTooltipPlace from '@repo/design-system/ui/chart-tooltip-place';
import type { RadialChartName, RadialChartOptions } from '@repo/design-system/ui/radial-chart';
import * as RadialSector from '@repo/design-system/ui/radial-sector';
import { variants } from '@repo/design-system/ui/radial-variants';

/** The step `d3` takes between about `count` ticks of a zero-based domain. */
function tickStep(maximum: number, count: number) {
  const step = maximum / count;
  const power = Math.floor(Math.log10(step));
  const error = step / 10 ** power;
  let factor = 1;
  if (error >= Math.sqrt(50)) {
    factor = 10;
  } else if (error >= Math.sqrt(10)) {
    factor = 5;
  } else if (error >= Math.sqrt(2)) {
    factor = 2;
  }
  return factor * 10 ** power;
}

/**
 * Builds renderer-neutral radial bar geometry the way the source's `recharts` lays out a 250px chart.
 * The radius scale has one slot per row (and a spare one when the chart has a radius axis). A bar
 * sits in its slot with a tenth of the slot as margin, rounded down to whole pixels.
 */
export function radialChartGeometry(name: RadialChartName, options: RadialChartOptions = {}) {
  const variant = variants[name];
  const width = Math.max(1, options.width ?? 250);
  const height = Math.max(1, options.height ?? width);
  const cx = width / 2;
  const cy = height / 2;
  const { startAngle, endAngle, innerRadius, outerRadius, rows, series } = variant;
  const slots = rows.length + (variant.axis ? 1 : 0);
  const step = (outerRadius - innerRadius) / slots;
  const margin = step * 0.1;
  const room = step - margin * 2;
  const thickness = room > 1 ? Math.floor(room) : room;
  const ticks = globalThis.Array.from({ length: slots }, (_, slot) => innerRadius + step * slot);
  const sum = (row: (typeof rows)[number]) =>
    series.reduce((total, item) => total + (row.values[item.key] ?? 0), 0);
  const peak = Math.max(
    0,
    ...rows.map((row) => (variant.stacked ? sum(row) : (row.values[series[0]?.key ?? ''] ?? 0))),
  );
  const angleAt = (value: number) =>
    peak > 0 ? startAngle + (value / peak) * (endAngle - startAngle) : startAngle;
  const group = { cx, cy };
  const items = series.map((item, seriesIndex) => ({
    key: item.key,
    label: item.label,
    bars: rows.map((row, rowIndex) => {
      const value = row.values[item.key] ?? 0;
      const lower = variant.stacked
        ? series
            .slice(0, seriesIndex)
            .reduce((total, earlier) => total + (row.values[earlier.key] ?? 0), 0)
        : 0;
      const inner = innerRadius + step * rowIndex + margin - step / 2;
      const bar = {
        ...group,
        innerRadius: inner,
        outerRadius: inner + thickness,
        startAngle: angleAt(lower),
        endAngle: angleAt(lower + value),
      };
      return {
        key: `${item.key}-${row.key}`,
        row,
        value,
        color: item.color ?? row.color,
        ...bar,
        path: RadialSector.sectorPath(bar, variant.cornerRadius),
        track: variant.background
          ? RadialSector.sectorPath({ ...bar, startAngle, endAngle }, variant.cornerRadius)
          : undefined,
      };
    }),
  }));
  const spokes =
    variant.grid === 'rings' && peak > 0
      ? globalThis.Array.from({ length: Math.floor(peak / tickStep(peak, 10)) + 1 }, (_, index) => {
          const angle = angleAt(index * tickStep(peak, 10));
          return {
            from: RadialSector.polarPoint(cx, cy, innerRadius, angle),
            to: RadialSector.polarPoint(cx, cy, outerRadius, angle),
          };
        })
      : [];
  const total = variant.stacked
    ? rows.reduce((all, row) => all + sum(row), 0)
    : (rows[0]?.values[series[0]?.key ?? ''] ?? 0);
  const labels = variant.labels
    ? (items[0]?.bars ?? []).map((bar, index) => {
        const radius = (bar.innerRadius + bar.outerRadius) / 2;
        const labelAngle = bar.startAngle + 5;
        const finish = RadialSector.polarPoint(cx, cy, radius, labelAngle + 359);
        const begin = RadialSector.polarPoint(cx, cy, radius, labelAngle);
        return {
          id: `${name}-label-${index}`,
          text: bar.row.label,
          path: `M${begin.x},${begin.y} A${radius},${radius},0,1,0,${finish.x},${finish.y}`,
        };
      })
    : [];
  return {
    name,
    title: variant.title,
    variant,
    width,
    height,
    cx,
    cy,
    bounds: { x: 5, y: 5, width: Math.max(1, width - 10), height: Math.max(1, height - 10) },
    ticks,
    items,
    spokes,
    rings: variant.grid === 'rings' ? ticks : [],
    discs: variant.discs,
    labels,
    center: variant.center
      ? { size: variant.center, value: total.toLocaleString('en-US'), text: 'Visitors' }
      : undefined,
  };
}
/** @public */
export type RadialChartGeometry = ReturnType<typeof radialChartGeometry>;

/** The inspected row and where `recharts` anchors the tooltip, in the chart's own units. */
type Inspect = { readonly index: number; readonly x: number; readonly y: number };
const away: Inspect = { index: -1, x: 0, y: 0 };

/** The tick of the radius scale nearest a radius, as `recharts` picks the active tick. */
function nearestTick(ticks: ReadonlyArray<number>, radius: number) {
  const last = ticks.length - 1;
  const index = ticks.findIndex(
    (tick, at) => at === last || radius <= (tick + (ticks[at + 1] ?? tick)) / 2,
  );
  return Math.max(0, index);
}

/**
 * What a pointer at (x, y) inspects. Within the chart's ring and angles it picks the row whose
 * radius tick is nearest, and anchors the tooltip at that tick's radius along the pointer's angle.
 * A tick past the last row inspects nothing.
 */
export function radialHover(scene: RadialChartGeometry, x: number, y: number): Inspect {
  const { variant } = scene;
  if (!variant.tooltip) {
    return away;
  }
  const { radius, angle } = RadialSector.angleOf(scene.cx, scene.cy, x, y);
  if (radius < variant.innerRadius || radius > variant.outerRadius) {
    return away;
  }
  if (!RadialSector.angleWithin(angle, variant.startAngle, variant.endAngle)) {
    return away;
  }
  const index = nearestTick(scene.ticks, radius);
  if (index >= variant.rows.length) {
    return away;
  }
  return {
    index,
    ...RadialSector.polarPoint(scene.cx, scene.cy, scene.ticks[index] ?? radius, angle),
  };
}

/** What the tooltip says about one row, or nothing when no row is inspected. */
export function radialTooltip(scene: RadialChartGeometry, index: number) {
  const { tooltip } = scene.variant;
  const row = scene.variant.rows[index];
  if (!tooltip || !row) {
    return;
  }
  return {
    heading: tooltip.heading ? String(index) : undefined,
    rows: scene.items.flatMap((item) => {
      const bar = item.bars[index];
      if (!bar) {
        return [];
      }
      return [
        {
          key: item.key,
          label: tooltip.names === 'row' ? row.label : item.label,
          color: bar.color,
          value: bar.value.toLocaleString('en-US'),
        },
      ];
    }),
  };
}

/** The spot beside the anchor where the tooltip card goes. */
export function radialTooltipSpot(
  scene: RadialChartGeometry,
  anchor: { readonly x: number; readonly y: number },
  size: { readonly width: number; readonly height: number },
) {
  return ChartTooltipPlace.placeChartTooltip(scene.bounds, anchor, size);
}

/** A card size guess for a host that cannot measure it. */
export function radialTooltipSize(tip: NonNullable<ReturnType<typeof radialTooltip>>) {
  return ChartTooltipPlace.estimateChartTooltipSize(tip);
}

/** The pointer for an arrow key on the chart, or none when the key does nothing. */
export function radialKeyStep(scene: RadialChartGeometry, index: number, key: string) {
  const count = scene.variant.tooltip ? scene.variant.rows.length : 0;
  if (count === 0) {
    return;
  }
  if (key === 'Escape') {
    return away;
  }
  let next = -1;
  if (index < 0 && key.startsWith('Arrow')) {
    next = 0;
  } else if (key === 'ArrowRight' || key === 'ArrowUp') {
    next = (index + 1) % count;
  } else if (key === 'ArrowLeft' || key === 'ArrowDown') {
    next = (index - 1 + count) % count;
  } else {
    return;
  }
  const bar = scene.items[0]?.bars[next];
  if (!bar) {
    return;
  }
  const radius = scene.ticks[next] ?? (bar.innerRadius + bar.outerRadius) / 2;
  const angle = (bar.startAngle + bar.endAngle) / 2;
  return { index: next, ...RadialSector.polarPoint(scene.cx, scene.cy, radius, angle) };
}

/** What a screen reader hears for the chart: each row and its series. */
export function radialSummary(scene: RadialChartGeometry) {
  return scene.variant.rows
    .map(
      (row) =>
        `${row.label}: ${scene.variant.series
          .map(
            (item) =>
              `${scene.variant.series.length > 1 ? `${item.label} ` : ''}${(row.values[item.key] ?? 0).toLocaleString('en-US')}`,
          )
          .join(', ')}`,
    )
    .join('; ');
}
