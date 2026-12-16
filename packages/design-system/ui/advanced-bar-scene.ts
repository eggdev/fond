import * as AdvancedBarGeometry from '@repo/design-system/ui/advanced-bar-geometry';
import type { PlotBasis } from '@repo/design-system/ui/advanced-bar-geometry';
import type { AdvancedBarProps } from '@repo/design-system/ui/advanced-bar-options';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';

const boxOffset = 14;
const boxEstimate = 176;

function buildAnnotations(props: AdvancedBarProps, basis: PlotBasis) {
  const count = props.rows.length;
  const referenceAreas = props.referenceAreas.map((area, idx) => {
    const p1 = basis.valToPos(area.y1);
    const p2 = basis.valToPos(area.y2);
    return basis.isVertical
      ? {
          key: `ref-${idx}`,
          x: 0,
          y: Math.min(p1, p2),
          width: basis.innerWidth,
          height: Math.abs(p2 - p1),
          color: area.color,
          label: area.label ?? `${area.y1}–${area.y2}`,
        }
      : {
          key: `ref-${idx}`,
          x: Math.min(p1, p2),
          y: 0,
          width: Math.abs(p2 - p1),
          height: basis.innerHeight,
          color: area.color,
          label: area.label ?? `${area.y1}–${area.y2}`,
        };
  });
  const weekends = props.weekends
    ? props.rows.flatMap((row, i) =>
        row.isWeekend
          ? [
              basis.isVertical
                ? {
                    key: `wk-${i}`,
                    x: i * basis.step,
                    y: 0,
                    width: basis.step,
                    height: basis.innerHeight,
                  }
                : {
                    key: `wk-${i}`,
                    x: 0,
                    y: i * basis.step,
                    width: basis.innerWidth,
                    height: basis.step,
                  },
            ]
          : [],
      )
    : [];
  const deadlines = props.deadlines.flatMap((dl, idx) => {
    let best = -1;
    let bestDiff = Number.POSITIVE_INFINITY;
    for (let i = 0; i < count; i++) {
      const t = props.rows[i]?.time;
      if (t !== null && t !== undefined && Math.abs(t - dl.time) < bestDiff) {
        bestDiff = Math.abs(t - dl.time);
        best = i;
      }
    }
    if (best < 0) {
      return [];
    }
    const pos = basis.bandStart(best) + basis.bandSize / 2;
    return [
      {
        key: `dl-${idx}`,
        x1: basis.isVertical ? pos : 0,
        y1: basis.isVertical ? 0 : pos,
        x2: basis.isVertical ? pos : basis.innerWidth,
        y2: basis.isVertical ? basis.innerHeight : pos,
        color: dl.color,
        label: dl.label,
      },
    ];
  });
  const trendLines = props.trendLines.flatMap((tl, idx) => {
    const s = props.series.find((entry) => entry.key === tl.dataKey);
    if (!s || count < 2) {
      return [];
    }
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (let i = 0; i < count; i++) {
      const v = s.values[i] ?? 0;
      sumX += i;
      sumY += v;
      sumXY += i * v;
      sumXX += i * i;
    }
    const slope = (count * sumXY - sumX * sumY) / (count * sumXX - sumX * sumX || 1);
    const intercept = (sumY - slope * sumX) / count;
    const vStart = intercept;
    const vEnd = intercept + slope * (count - 1);
    const cStart = basis.bandStart(0) + basis.bandSize / 2;
    const cEnd = basis.bandStart(count - 1) + basis.bandSize / 2;
    return [
      {
        key: `tl-${idx}`,
        x1: basis.isVertical ? cStart : basis.valToPos(vStart),
        y1: basis.isVertical ? basis.valToPos(vStart) : cStart,
        x2: basis.isVertical ? cEnd : basis.valToPos(vEnd),
        y2: basis.isVertical ? basis.valToPos(vEnd) : cEnd,
        color: tl.color,
        gradientEnd: tl.gradientEnd,
      },
    ];
  });
  return { referenceAreas, weekends, deadlines, trendLines };
}

export function advancedBarScene(props: AdvancedBarProps, width: number, height: number) {
  const ratio = props.aspectRatio === '3 / 1' ? 3 : 2;
  const size = width > 0 && height > 0 ? { width, height } : { width: 720, height: 720 / ratio };
  const { margin, orientation } = props;
  const innerWidth = Math.max(1, size.width - margin.left - margin.right);
  const innerHeight = Math.max(1, size.height - margin.top - margin.bottom);
  const count = props.rows.length;
  const domain = AdvancedBarGeometry.computeValueDomain(props);
  const span = domain[1] - domain[0] || 1;
  const isVertical = orientation === 'vertical';
  const valToPos = (v: number) =>
    isVertical ? innerHeight * (1 - (v - domain[0]) / span) : ((v - domain[0]) / span) * innerWidth;
  const axisSpan = isVertical ? innerWidth : innerHeight;
  const step = count > 0 ? axisSpan / count : axisSpan;
  const bandSize = Math.max(4, step * (1 - props.barGap));
  const bandPad = (step - bandSize) / 2;
  const basis: PlotBasis = {
    innerWidth,
    innerHeight,
    isVertical,
    baseline: valToPos(0),
    step,
    bandSize,
    bandStart: (i: number) => i * step + bandPad,
    valToPos,
  };
  const { bars, squareTracks } = AdvancedBarGeometry.buildBars(props, basis);
  const annotations = buildAnnotations(props, basis);
  const skCount = count > 0 ? count : 12;
  const skStep = innerWidth / skCount;
  const skWidth = Math.max(4, skStep * 0.68);
  const skeletonBars =
    props.status === 'loading'
      ? globalThis.Array.from({ length: skCount }, (_, i) => {
          const bh = Math.max(
            12,
            innerHeight * (0.22 + AdvancedBarGeometry.hashFract((i + 1) * 12.9898) * 0.62),
          );
          return {
            key: `sk-${i}`,
            x: i * skStep + (skStep - skWidth) / 2,
            y: innerHeight - bh,
            width: skWidth,
            height: bh,
          };
        })
      : [];
  return {
    ...size,
    margin,
    innerWidth,
    innerHeight,
    orientation,
    isVertical,
    baseline: basis.baseline,
    valueTicks: Scales.linearTicks(domain, 5).map((value) => ({
      value,
      pos: valToPos(value),
      label: Format.axisValue(value),
    })),
    categoryTicks: props.rows.map((row, index) => ({
      index,
      pos: basis.bandStart(index) + bandSize / 2,
      label: row.label,
    })),
    bars,
    squareTracks,
    ...annotations,
    weekendStyle: props.weekends,
    skeletonBars,
    pulseBar:
      props.pulse && props.pulse.activeIndex >= 0
        ? (bars.find((b) => b.categoryIndex === props.pulse?.activeIndex) ?? null)
        : null,
    pulsePaused: props.pulse?.paused ?? true,
    hitBands: props.rows.map((row, index) =>
      isVertical
        ? {
            index,
            label: row.tooltipTitle,
            x: index * step,
            y: 0,
            width: step,
            height: innerHeight,
          }
        : {
            index,
            label: row.tooltipTitle,
            x: 0,
            y: index * step,
            width: innerWidth,
            height: step,
          },
    ),
    rows: props.rows,
    series: props.series,
    status: props.status,
    loadingFill: props.loadingFill ?? props.series[0]?.color ?? '#9b9eab',
    showGridHorizontal: props.showGridHorizontal,
    showGridVertical: props.showGridVertical,
    depthShadow: props.depth?.groundShadow ?? 0,
  };
}
export type AdvancedBarScene = ReturnType<typeof advancedBarScene>;

export function advancedBarIndexAt(scene: AdvancedBarScene, x: number, y: number) {
  if (
    scene.status === 'loading' ||
    x < 0 ||
    y < 0 ||
    x > scene.innerWidth ||
    y > scene.innerHeight
  ) {
    return -1;
  }
  const hit = scene.hitBands.find(
    (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height,
  );
  return hit?.index ?? -1;
}

export function advancedBarOpacity(
  seriesIndex: number,
  categoryIndex: number,
  hoveredCategory: number,
  legendHoveredIndex: number | null,
) {
  if (legendHoveredIndex !== null && legendHoveredIndex !== seriesIndex) {
    return 0.3;
  }
  if (hoveredCategory >= 0 && hoveredCategory !== categoryIndex) {
    return 0.35;
  }
  return 1;
}

function placeBox(scene: AdvancedBarScene, anchorX: number, anchorY: number, boxWidth: number) {
  const est = boxWidth > 0 ? boxWidth : boxEstimate;
  const flipped = anchorX + est + boxOffset > scene.width;
  const top = Math.max(8, Math.min(scene.height - 96, anchorY));
  if (!flipped) {
    return { flipped, top, left: anchorX + boxOffset };
  }
  if (boxWidth > 0) {
    return { flipped, top, left: Math.max(8, anchorX - boxOffset - boxWidth) };
  }
  return { flipped, top, right: Math.max(8, scene.width - anchorX + boxOffset) };
}

export function advancedBarHover(scene: AdvancedBarScene, index: number, boxWidth: number) {
  const row = scene.rows[index];
  const band = scene.hitBands[index];
  if (!row || !band || scene.status === 'loading') {
    return null;
  }
  const anchorX =
    scene.margin.left +
    (scene.isVertical ? band.x + band.width / 2 : Math.min(scene.innerWidth * 0.6, band.width));
  const anchorY = scene.margin.top + (scene.isVertical ? 12 : band.y + band.height / 2);
  return {
    index,
    title: row.tooltipTitle,
    band,
    box: placeBox(scene, anchorX, anchorY, boxWidth),
    rows: scene.series.map((s) => ({
      key: s.key,
      label: s.label,
      color: s.color,
      value: Format.groupedInteger(s.values[index] ?? 0),
    })),
  };
}
export type AdvancedBarHover = NonNullable<ReturnType<typeof advancedBarHover>>;

export function advancedBarSummary(hover: AdvancedBarHover) {
  return `${hover.title}: ${hover.rows.map((r) => `${r.label} ${r.value}`).join(', ')}`;
}
