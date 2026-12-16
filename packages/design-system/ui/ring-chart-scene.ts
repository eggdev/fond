import * as PieGeometry from '@repo/design-system/ui/pie-geometry';
import * as UiRingChartOptions from '@repo/design-system/ui/ring-chart-options';
import type { RingChartOptions } from '@repo/design-system/ui/ring-chart-options';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import { arc as d3Arc } from 'd3-shape';

const TAU = Math.PI * 2;
/** How much a lit ring grows on each side. */
const growth = 2;

function ringPath(inner: number, outer: number, sweep: number, corner: number) {
  if (sweep <= 0 || !(outer > inner)) {
    return '';
  }
  return (
    d3Arc<{ readonly cx: number }>()
      .innerRadius(inner)
      .outerRadius(outer)
      .cornerRadius(corner)
      .startAngle(0)
      .endAngle(sweep)({ cx: 0 }) ?? ''
  );
}

/** Renderer-neutral geometry of concentric progress rings: tracks, arcs, the lit variant of each, and the inspection card. */
export function ringChartScene(options: RingChartOptions = {}) {
  const data = options.data ?? UiRingChartOptions.ringData;
  const size = Math.max(40, options.size ?? 260);
  const strokeWidth = Math.max(2, options.strokeWidth ?? 16);
  const gap = Math.max(0, options.ringGap ?? 6);
  const cx = size / 2;
  const cy = size / 2;
  const round = (options.lineCap ?? 'round') === 'round';
  const hole = Math.max(0, options.baseInnerRadius ?? 60);
  const rings = data.map((datum, index) => {
    const slot = data.length - 1 - index;
    const inner = hole + slot * (strokeWidth + gap);
    const outer = inner + strokeWidth;
    const fraction =
      datum.maxValue > 0 ? SpecialtyChartShared.clamp(datum.value / datum.maxValue, 0, 1) : 0;
    const corner = round ? strokeWidth / 2 : 0;
    const percent = Math.round(fraction * 100);
    return {
      index,
      label: datum.label,
      value: datum.value,
      maxValue: datum.maxValue,
      fraction,
      percent,
      color:
        datum.color ??
        SpecialtyChartShared.specialtyPalette[
          index % SpecialtyChartShared.specialtyPalette.length
        ] ??
        SpecialtyChartShared.specialtyPalette[0],
      innerRadius: inner,
      outerRadius: outer,
      radius: (inner + outer) / 2,
      track: PieGeometry.translatePath(ringPath(inner, outer, TAU, 0), cx, cy),
      path: PieGeometry.translatePath(ringPath(inner, outer, fraction * TAU, corner), cx, cy),
      grownPath: PieGeometry.translatePath(
        ringPath(inner - growth, outer + growth, fraction * TAU, corner + growth),
        cx,
        cy,
      ),
      end: SpecialtyChartShared.polar(cx, cy, (inner + outer) / 2, fraction * TAU),
      summary: `${datum.label}: ${datum.value} of ${datum.maxValue}, ${percent}%`,
    };
  });
  const box = { width: size, height: size };
  return {
    size,
    width: size,
    height: size,
    cx,
    cy,
    baseInnerRadius: hole,
    rings,
    total: data.reduce((sum, datum) => sum + datum.value, 0),
    ariaLabel: options.ariaLabel ?? 'Progress rings',
    glow: options.glow ?? false,
    tooltip(index: number | null | undefined) {
      const ring = index === null || index === undefined ? undefined : rings[index];
      if (!ring) {
        return null;
      }
      return SpecialtyChartShared.placeTip(
        {
          title: ring.label,
          rows: [
            { label: 'Progress', value: `${ring.value} / ${ring.maxValue}`, color: ring.color },
            { label: 'Complete', value: `${ring.percent}%` },
          ],
        },
        ring.end,
        box,
      );
    },
    /** The ring under a point, counting the gap on each side of it. -1 for none. */
    hit(x: number, y: number) {
      const distance = Math.hypot(x - cx, y - cy);
      return rings.findIndex(
        (ring) => distance >= ring.innerRadius - gap / 2 && distance <= ring.outerRadius + gap / 2,
      );
    },
  };
}
