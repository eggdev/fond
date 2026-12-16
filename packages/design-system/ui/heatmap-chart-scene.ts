import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as HeatmapChartOptions from '@repo/design-system/ui/heatmap-chart-options';
import type { HeatmapProps } from '@repo/design-system/ui/heatmap-chart-options';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabels = [
  { row: 1, label: 'Mon' },
  { row: 3, label: 'Wed' },
  { row: 5, label: 'Fri' },
] as const;

export type HeatmapCellScene = {
  readonly index: number;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly radius: number;
  readonly count: number;
  readonly level: number;
  readonly color: string;
  readonly dateLabel: string;
};

type HeatmapAxisTick = {
  readonly x: number;
  readonly label: string;
};

type HeatmapRowTick = {
  readonly y: number;
  readonly label: string;
};

type HeatmapSeparatorLine = {
  readonly x: number;
  readonly y1: number;
  readonly y2: number;
  readonly dashed: boolean;
  readonly label: string | null;
};

export type HeatmapScene = {
  readonly width: number;
  readonly height: number;
  readonly plotLeft: number;
  readonly plotTop: number;
  readonly plotWidth: number;
  readonly plotHeight: number;
  readonly cellSize: number;
  readonly gap: number;
  readonly cells: ReadonlyArray<HeatmapCellScene>;
  readonly xTicks: ReadonlyArray<HeatmapAxisTick>;
  readonly yTicks: ReadonlyArray<HeatmapRowTick>;
  readonly separators: ReadonlyArray<HeatmapSeparatorLine>;
  readonly palette: ReadonlyArray<string>;
  readonly maxCount: number;
  readonly status: 'ready' | 'loading';
  readonly loadingLabel: string;
  readonly activeScale: number;
  readonly inactiveScale: number;
  readonly inactiveOpacity: number;
};

function levelFor(count: number, maxCount: number, steps: number): number {
  if (count <= 0 || maxCount <= 0) {
    return 0;
  }
  const ratio = count / maxCount;
  return Math.min(steps - 1, Math.max(1, Math.ceil(ratio * (steps - 1))));
}

/** Deterministic rounded rectangle SVG path, safe on both web and iOS Fabric. */
export function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rad = Math.min(r, w / 2, h / 2);
  if (rad <= 0) {
    return `M${x},${y} h${w} v${h} h${-w} Z`;
  }
  return (
    `M${x + rad},${y} H${x + w - rad} ` +
    `A${rad},${rad} 0 0 1 ${x + w},${y + rad} ` +
    `V${y + h - rad} ` +
    `A${rad},${rad} 0 0 1 ${x + w - rad},${y + h} ` +
    `H${x + rad} ` +
    `A${rad},${rad} 0 0 1 ${x},${y + h - rad} ` +
    `V${y + rad} ` +
    `A${rad},${rad} 0 0 1 ${x + rad},${y} Z`
  );
}

function separatorColumns(props: HeatmapProps): Map<number, string | null> {
  const map = new Map<number, string | null>();
  const cols = props.data.length;
  if (props.separatorKind === 'every' && props.separatorEvery > 0) {
    for (let c = props.separatorEvery; c < cols; c += props.separatorEvery) {
      map.set(c, null);
    }
    return map;
  }
  if (props.separatorKind === 'quarter') {
    let prevQuarter = -1;
    for (let c = 0; c < cols; c++) {
      const first = props.data[c]?.bins[0];
      if (!first) {
        continue;
      }
      const q = Math.floor(new Date(first.time).getMonth() / 3);
      if (prevQuarter !== -1 && q !== prevQuarter) {
        map.set(c, `Q${q + 1}`);
      }
      prevQuarter = q;
    }
  }
  return map;
}

function maxBinCount(data: HeatmapProps['data']): number {
  let max = 0;
  for (const col of data) {
    for (const bin of col.bins) {
      if (bin.count > max) {
        max = bin.count;
      }
    }
  }
  return max;
}

function buildMonthTicks(
  data: HeatmapProps['data'],
  colX: ReadonlyArray<number>,
  plotLeft: number,
): ReadonlyArray<HeatmapAxisTick> {
  const ticks: HeatmapAxisTick[] = [];
  let lastMonth = -1;
  let lastTickX = -40;
  for (let c = 0; c < data.length; c++) {
    const first = data[c]?.bins[0];
    if (!first) {
      continue;
    }
    const month = new Date(first.time).getMonth();
    const x = colX[c] ?? plotLeft;
    if (month !== lastMonth && x - lastTickX >= 28) {
      ticks.push({ x, label: months[month] ?? '' });
      lastMonth = month;
      lastTickX = x;
    }
  }
  return ticks;
}

function buildCells(
  props: HeatmapProps,
  colX: ReadonlyArray<number>,
  palette: ReadonlyArray<string>,
  maxCount: number,
  plotLeft: number,
  plotTop: number,
  cellSize: number,
  step: number,
): ReadonlyArray<HeatmapCellScene> {
  const cells: HeatmapCellScene[] = [];
  const radius = Math.max(1.5, Math.min(3, cellSize * 0.22));
  let flatIndex = 0;
  for (let c = 0; c < props.data.length; c++) {
    const col = props.data[c];
    const x = colX[c] ?? plotLeft;
    if (!col) {
      continue;
    }
    for (let r = 0; r < col.bins.length; r++) {
      const bin = col.bins[r];
      if (!bin) {
        continue;
      }
      const isLoading = props.status === 'loading';
      const level = isLoading
        ? (c + r) % HeatmapChartOptions.HEATMAP_SKELETON_PALETTE.length
        : levelFor(bin.count, maxCount, palette.length);
      const color = isLoading
        ? (HeatmapChartOptions.HEATMAP_SKELETON_PALETTE[level] ??
          HeatmapChartOptions.HEATMAP_SKELETON_PALETTE[0])
        : (palette[level] ?? palette[0] ?? 'var(--hover)');
      cells.push({
        index: flatIndex,
        col: c,
        row: bin.bin,
        x,
        y: plotTop + bin.bin * step,
        size: cellSize,
        radius,
        count: bin.count,
        level,
        color,
        dateLabel: Format.weekdayDate(new Date(bin.time)),
      });
      flatIndex += 1;
    }
  }
  return cells;
}

/** Computes complete heatmap geometry from props and container width. */
export function heatmapScene(props: HeatmapProps, containerWidth: number): HeatmapScene {
  const cols = props.data.length;
  const rows = 7;
  const palette =
    props.palette.length >= 2 ? props.palette : [...HeatmapChartOptions.HEATMAP_PALETTE];
  const plotLeft = 32;
  const plotTop = props.separatorShowLabels ? 24 : 20;
  const width = Math.max(320, containerWidth || 720);
  const sepBefore = separatorColumns(props);
  const gap = 3;
  const availableW = Math.max(120, width - plotLeft - 8 - sepBefore.size * props.separatorSpacing);
  const rawCell = cols > 0 ? (availableW - Math.max(0, cols - 1) * gap) / cols : 10;
  const cellSize = Math.max(5, Math.min(16, rawCell));
  const step = cellSize + gap;
  const plotHeight = rows * cellSize + (rows - 1) * gap;
  const height = Math.ceil(plotTop + plotHeight + 8);
  const maxCount = maxBinCount(props.data);

  const colX: number[] = [];
  const separators: HeatmapSeparatorLine[] = [];
  let cursor = plotLeft;
  for (let c = 0; c < cols; c++) {
    if (sepBefore.has(c)) {
      separators.push({
        x: cursor - gap / 2 + props.separatorSpacing / 2,
        y1: plotTop,
        y2: plotTop + plotHeight,
        dashed: props.separatorStrokeStyle === 'dashed',
        label: props.separatorShowLabels ? (sepBefore.get(c) ?? null) : null,
      });
      cursor += props.separatorSpacing;
    }
    colX.push(cursor);
    cursor += step;
  }

  return {
    width,
    height,
    plotLeft,
    plotTop,
    plotWidth: Math.max(0, cursor - gap - plotLeft),
    plotHeight,
    cellSize,
    gap,
    cells: buildCells(props, colX, palette, maxCount, plotLeft, plotTop, cellSize, step),
    xTicks: buildMonthTicks(props.data, colX, plotLeft),
    yTicks: dayLabels.map(({ row, label }) => ({
      y: plotTop + row * step + cellSize / 2,
      label,
    })),
    separators,
    palette,
    maxCount,
    status: props.status,
    loadingLabel: props.loadingLabel,
    activeScale: props.activeScale,
    inactiveScale: props.inactiveScale,
    inactiveOpacity: props.inactiveOpacity,
  };
}

/** Hit-test a point in SVG coordinates against heatmap cells. */
export function heatmapCellAt(scene: HeatmapScene, px: number, py: number): number {
  if (scene.status === 'loading') {
    return -1;
  }
  const pad = scene.gap / 2 + 1;
  for (const cell of scene.cells) {
    if (
      px >= cell.x - pad &&
      px <= cell.x + cell.size + pad &&
      py >= cell.y - pad &&
      py <= cell.y + cell.size + pad
    ) {
      return cell.index;
    }
  }
  return -1;
}

/** Compute visual scale and opacity for a cell given the active cell or legend level. */
export function heatmapCellVisual(
  scene: HeatmapScene,
  cell: HeatmapCellScene,
  hoveredCell: number,
  hoveredLevel: number | null,
): { readonly scale: number; readonly opacity: number; readonly active: boolean } {
  if (scene.status === 'loading') {
    return { scale: 1, opacity: 0.72, active: false };
  }
  if (hoveredCell >= 0) {
    const active = cell.index === hoveredCell;
    return {
      scale: active ? scene.activeScale : scene.inactiveScale,
      opacity: active ? 1 : scene.inactiveOpacity,
      active,
    };
  }
  if (hoveredLevel !== null) {
    const active = cell.level === hoveredLevel;
    return {
      scale: active ? Math.min(1.25, scene.activeScale) : scene.inactiveScale,
      opacity: active ? 1 : scene.inactiveOpacity,
      active,
    };
  }
  return { scale: 1, opacity: 1, active: false };
}

/** Accessible summary for a single heatmap cell. */
export function heatmapSummary(cell: HeatmapCellScene): string {
  const unit = cell.count === 1 ? 'activity' : 'activities';
  return `${cell.dateLabel}: ${cell.count} ${unit}`;
}
