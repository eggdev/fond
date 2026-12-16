import type { AdvancedBarProps } from '@repo/design-system/ui/advanced-bar-options';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';

const depthMaxPx = 7;
const depthPerspectiveRatio = 0.45;

export function hashFract(n: number) {
  const x = Math.sin(n) * 43_758.5453;
  return x - Math.floor(x);
}

export function computeValueDomain(props: AdvancedBarProps): readonly [number, number] {
  let min = 0;
  let max = 0;
  if (props.stacked) {
    for (let i = 0; i < props.rows.length; i++) {
      let pos = 0;
      let neg = 0;
      for (const s of props.series) {
        const v = s.values[i] ?? 0;
        if (v >= 0) {
          pos += v;
        } else {
          neg += v;
        }
      }
      max = Math.max(max, pos);
      min = Math.min(min, neg);
    }
  } else {
    for (const s of props.series) {
      for (const v of s.values) {
        max = Math.max(max, v);
        min = Math.min(min, v);
      }
    }
  }
  for (const area of props.referenceAreas) {
    max = Math.max(max, area.y1, area.y2);
    min = Math.min(min, area.y1, area.y2);
  }
  if (max === 0 && min === 0) {
    return [0, 100];
  }
  return Scales.niceDomain([min < 0 ? min * 1.1 : 0, max > 0 ? max * 1.1 : 0], 5);
}

function squarePositions(lengthPx: number, size: number, gap: number, fit: boolean) {
  const empty: number[] = [];
  if (lengthPx <= 0 || size <= 0) {
    return { count: 0, positions: empty, height: 0 };
  }
  if (fit) {
    const count = Math.max(1, Math.floor((lengthPx + gap) / (size + gap)));
    const effGap = count > 1 ? Math.max(0, (lengthPx - count * size) / (count - 1)) : 0;
    const step = size + effGap;
    return {
      count,
      height: lengthPx,
      positions: globalThis.Array.from({ length: count }, (_, i) => lengthPx - size - i * step),
    };
  }
  const step = size + gap;
  const count = Math.max(1, Math.round(lengthPx / step));
  const height = count * size + Math.max(0, count - 1) * gap;
  return {
    count,
    height,
    positions: globalThis.Array.from({ length: count }, (_, i) => height - size - i * step),
  };
}

function depthFaces(
  x: number,
  topY: number,
  bottomY: number,
  width: number,
  depth: number,
  rise: number,
  rightOfCenter: boolean,
) {
  const sx = rightOfCenter ? x : x + width;
  const dx = rightOfCenter ? -depth : depth;
  return {
    sidePath: `M ${sx} ${topY} L ${sx + dx} ${topY - rise} L ${sx + dx} ${bottomY - rise} L ${sx} ${bottomY} Z`,
    lidPath: `M ${x} ${topY} L ${x + width} ${topY} L ${x + width + dx} ${topY - rise} L ${x + dx} ${topY - rise} Z`,
    shadowPath: `M ${x} ${bottomY} L ${x + width} ${bottomY} L ${x + width + dx} ${bottomY - rise * 0.5} L ${x + dx} ${bottomY - rise * 0.5} Z`,
    topGlassY: topY,
    topGlassHeight: Math.min(6, (bottomY - topY) * 0.25),
  };
}

type BarRect = {
  readonly key: string;
  readonly categoryIndex: number;
  readonly seriesIndex: number;
  readonly color: string;
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly gradientStops: ReadonlyArray<{ readonly offset: number; readonly color: string }>;
  readonly depth?: ReturnType<typeof depthFaces> | undefined;
  readonly squareCells?:
    | ReadonlyArray<{
        readonly x: number;
        readonly y: number;
        readonly size: number;
      }>
    | undefined;
};

export type PlotBasis = {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly isVertical: boolean;
  readonly baseline: number;
  readonly step: number;
  readonly bandSize: number;
  readonly bandStart: (i: number) => number;
  readonly valToPos: (v: number) => number;
};

type RectBox = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

function computeRectBox(
  props: AdvancedBarProps,
  basis: PlotBasis,
  start: number,
  sIdx: number,
  subSize: number,
  groupGap: number,
  value: number,
  p0: number,
  p1: number,
): RectBox {
  const gapOffset = props.stacked && sIdx > 0 && value !== 0 ? props.stackGap : 0;
  const minH = props.depth ? props.depth.minBarHeight : 0;
  if (basis.isVertical) {
    const x = props.stacked ? start : start + sIdx * (subSize + groupGap);
    const rawH = Math.abs(p0 - p1);
    const height = value === 0 && minH > 0 ? minH : Math.max(minH, rawH - gapOffset);
    let y = value >= 0 ? Math.min(p0, p1) : basis.baseline;
    if (value === 0 && minH > 0) {
      y = basis.baseline - minH;
    }
    return { x, y, width: subSize, height };
  }
  const y = props.stacked ? start : start + sIdx * (subSize + groupGap);
  const width = Math.max(0, Math.abs(p1 - p0) - gapOffset);
  const x = Math.min(p0, p1) + (value >= 0 ? gapOffset : 0);
  return { x, y, width, height: subSize };
}

function computeDepthForBox(
  props: AdvancedBarProps,
  basis: PlotBasis,
  box: RectBox,
  maxDepth: number,
) {
  if (!props.depth || !basis.isVertical || maxDepth <= 0.5) {
    return;
  }
  const center = box.x + box.width / 2;
  const absOffset = Math.min(
    1,
    Math.abs(center - basis.innerWidth / 2) / (basis.innerWidth / 2 || 1),
  );
  const d = absOffset * Math.min(maxDepth, Math.max(0, box.height));
  if (d <= 0.5) {
    return;
  }
  return depthFaces(
    box.x,
    box.y,
    box.y + box.height,
    box.width,
    d,
    d * depthPerspectiveRatio,
    center > basis.innerWidth / 2,
  );
}

function computeSquaresForBox(
  props: AdvancedBarProps,
  basis: PlotBasis,
  box: RectBox,
  i: number,
  sIdx: number,
  tracks: {
    readonly key: string;
    readonly x: number;
    readonly y: number;
    readonly size: number;
  }[],
) {
  if (!props.squares || !basis.isVertical) {
    return;
  }
  const sqSize = Math.max(4, Math.min(box.width, 16));
  const sqX = box.x + (box.width - sqSize) / 2;
  if (props.squares.showTrack) {
    const track = squarePositions(
      basis.innerHeight,
      sqSize,
      props.squares.squareGap,
      props.squares.fit,
    );
    for (let ti = 0; ti < track.positions.length; ti++) {
      tracks.push({
        key: `tr-${i}-${sIdx}-${ti}`,
        x: sqX,
        y: basis.baseline - track.height + (track.positions[ti] ?? 0),
        size: sqSize,
      });
    }
  }
  const layout = squarePositions(box.height, sqSize, props.squares.squareGap, props.squares.fit);
  return layout.positions.map((py) => ({
    x: sqX,
    y: basis.baseline - layout.height + py,
    size: sqSize,
  }));
}

export function buildBars(props: AdvancedBarProps, basis: PlotBasis) {
  const seriesCount = Math.max(1, props.series.length);
  const groupGap = props.squares ? props.squares.groupGap : Math.min(4, basis.bandSize * 0.1);
  const subSize = props.stacked
    ? basis.bandSize
    : Math.max(2, (basis.bandSize - groupGap * (seriesCount - 1)) / seriesCount);
  const maxDepth = props.depth
    ? Math.min(subSize * 0.22, Math.max(0, basis.step - basis.bandSize - 1), depthMaxPx)
    : 0;
  const bars: BarRect[] = [];
  const squareTracks: {
    readonly key: string;
    readonly x: number;
    readonly y: number;
    readonly size: number;
  }[] = [];

  for (let i = 0; i < props.rows.length; i++) {
    const start = basis.bandStart(i);
    let posAcc = 0;
    let negAcc = 0;
    for (let sIdx = 0; sIdx < props.series.length; sIdx++) {
      const s = props.series[sIdx];
      if (!s) {
        continue;
      }
      const value = s.values[i] ?? 0;
      let b0 = 0;
      if (props.stacked) {
        b0 = value >= 0 ? posAcc : negAcc;
      }
      const b1 = b0 + value;
      if (props.stacked && value >= 0) {
        posAcc = b1;
      } else if (props.stacked) {
        negAcc = b1;
      }
      const box = computeRectBox(
        props,
        basis,
        start,
        sIdx,
        subSize,
        groupGap,
        value,
        basis.valToPos(b0),
        basis.valToPos(b1),
      );
      bars.push({
        key: `bar-${i}-${s.key}`,
        categoryIndex: i,
        seriesIndex: sIdx,
        color: s.color,
        value,
        ...box,
        radius: props.squares ? 2 : 3,
        gradientStops: s.gradientStops,
        depth: computeDepthForBox(props, basis, box, maxDepth),
        squareCells: computeSquaresForBox(props, basis, box, i, sIdx, squareTracks),
      });
    }
  }
  return { bars, squareTracks };
}
