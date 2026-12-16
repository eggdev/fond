import * as ChartChromeAxes from '@repo/design-system/ui/chart-chrome-axes';
import type {
  LegendIcon,
  MiniColumn,
  MiniScene,
  MiniState,
  MiniTooltip,
} from '@repo/design-system/ui/chart-chrome-options';
import * as ChartChromeScene from '@repo/design-system/ui/chart-chrome-scene';
import type {
  PieSpec,
  ShowcaseCell,
  ShowcaseLegendItem,
  ShowcaseModel,
  ShowcaseTooltip,
} from '@repo/design-system/ui/shadcn-chart-showcase-options';

/** The viewBox of a legend icon. */
export const legendIconSize = 32;

/** A legend icon's outline, as Recharts draws a symbol type on a 32 point square. */
export const legendIconPaths: Readonly<globalThis.Record<LegendIcon, string>> = {
  square: 'M0,4h32v24h-32z',
  circle: ChartChromeAxes.circlePath(16, 16, 14),
  diamond: 'M16,2 L30,16 L16,30 L2,16 Z',
  triangle: 'M16,2 L30,28 H2 Z',
  cross: 'M12,2h8v10h10v8h-10v10h-8v-10h-10v-8h10z',
  star: 'M16 2l4.4 9.2 10 1.2-7.4 6.9 2 10L16 24.2 7 29.3l2-10L1.6 12.4l10-1.2z',
  wye: 'M14,2h4v12l11,6-2,3.5-11-6.3-11,6.3-2-3.5 11-6z',
  line: 'M0,14h32v4h-32z',
};

/** What a cell shows: its inspected row, and, for an interactive legend, the focused and hidden series. */
function cellState(model: ShowcaseModel, cell: ShowcaseCell): MiniState {
  const interactive = cell.legend?.interactive === true;
  return {
    hovered: model.cell === cell.id ? model.index : -1,
    active: interactive ? model.active : '',
    hidden: interactive ? model.hidden : [],
  };
}

const point = (cx: number, cy: number, r: number, angle: number) =>
  `${cx + r * Math.sin(angle)},${cy - r * Math.cos(angle)}`;

/** A pie: one slice per entry from the top, clockwise, each dimmed while another is inspected. */
function pieScene(spec: PieSpec, hovered: number): MiniScene {
  const radius = Math.min(spec.width, spec.height) / 2 - 8;
  const cx = spec.width / 2;
  const cy = spec.height / 2;
  const total = spec.slices.reduce((sum, slice) => sum + slice.value, 0);
  let angle = 0;
  const slices = spec.slices.map((data, index) => {
    const startAngle = angle;
    angle += (data.value / total) * Math.PI * 2;
    return { data, index, startAngle, endAngle: angle };
  });
  const paths = slices.map((slice) =>
    ChartChromeAxes.path(
      slice.data.key,
      `M${cx},${cy} L${point(cx, cy, radius, slice.startAngle)} A${radius},${radius} 0 ${slice.endAngle - slice.startAngle > Math.PI ? 1 : 0} 1 ${point(cx, cy, radius, slice.endAngle)} Z`,
      {
        fill: slice.data.color,
        stroke: 'surface',
        strokeWidth: 1,
        opacity: hovered >= 0 && hovered !== slice.index ? 0.5 : 1,
      },
    ),
  );
  const side = radius * 0.7;
  const columns: MiniColumn[] = slices.map((slice) => {
    const middle = (slice.startAngle + slice.endAngle) / 2;
    return {
      index: slice.index,
      x: cx + radius * 0.6 * Math.sin(middle) - side / 2,
      y: cy - radius * 0.6 * Math.cos(middle) - side / 2,
      width: side,
      height: side,
      label: slice.data.label,
    };
  });
  return {
    id: spec.id,
    title: spec.title,
    desc: spec.desc ?? '',
    width: spec.width,
    height: spec.height,
    paths,
    texts: [],
    columns,
  };
}

/** The scene of a cell's chart under the model. */
export function cellScene(cell: ShowcaseCell, model: ShowcaseModel): MiniScene {
  return cell.chart.kind === 'pie'
    ? pieScene(cell.chart.spec, model.cell === cell.id ? model.index : -1)
    : ChartChromeScene.miniChartScene(cell.chart.spec, cellState(model, cell));
}

function pieTooltip(spec: PieSpec, index: number): MiniTooltip {
  const slice = spec.slices[index];
  return {
    label: '',
    rows: slice
      ? [{ key: slice.key, name: slice.label, value: String(slice.value), color: slice.color }]
      : [],
  };
}

/** The tooltip of a cell's inspected row, with the cell's formatters applied. */
export function cellTooltip(
  cell: ShowcaseCell,
  model: ShowcaseModel,
): (MiniTooltip & { compact: boolean; separator: string }) | null {
  if (model.cell !== cell.id || model.index < 0) {
    return null;
  }
  const tooltip: ShowcaseTooltip = cell.tooltip ?? {};
  const base: MiniTooltip =
    cell.chart.kind === 'pie'
      ? pieTooltip(cell.chart.spec, model.index)
      : ChartChromeScene.miniTooltip(cell.chart.spec, cellState(model, cell), model.index);
  const rows = base.rows.map((row) => {
    const [value, name] = tooltip.format?.(Number(row.value), row.name) ?? [row.value, row.name];
    return { ...row, name, value };
  });
  return {
    label: tooltip.label ? tooltip.label(base.label) : base.label,
    rows,
    compact: tooltip.compact === true,
    separator: tooltip.separator ?? '',
  };
}

/** The rows of a cell's legend: the ones it names, or one per series that is not hidden by a click. */
export function legendRows(
  cell: ShowcaseCell,
  model: ShowcaseModel,
): ReadonlyArray<ShowcaseLegendItem & { readonly off: boolean }> {
  const { legend } = cell;
  if (legend === undefined || cell.chart.kind === 'pie') {
    return [];
  }
  const format = legend.format ?? ((name: string) => name);
  if (legend.items) {
    return legend.items.map((item) => ({ ...item, name: format(item.name), off: false }));
  }
  const { hidden } = cellState(model, cell);
  return cell.chart.spec.series.map((series) => ({
    key: series.key,
    name: format(series.name ?? series.label),
    color: series.color,
    icon: series.icon ?? legend.icon ?? 'square',
    off: series.hidden === true || hidden.includes(series.key),
  }));
}

/** A tooltip anchor: the center of the inspected area, as a share of the chart, and the side it opens on. */
export function tooltipAnchor(scene: MiniScene, index: number) {
  const column = scene.columns[index];
  if (!column) {
    return { left: 0, top: 0, right: false };
  }
  const x = ((column.x + column.width / 2) / scene.width) * 100;
  return { left: x, top: (column.y / scene.height) * 100, right: x > 55 };
}
