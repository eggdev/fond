import * as Native from '@effect/ui-native/Native';
import type { HeatmapChartOptions } from '@repo/design-system/ui/heatmap-chart-options';
import * as UiHeatmapChartOptions from '@repo/design-system/ui/heatmap-chart-options';
import * as HeatmapChartScene from '@repo/design-system/ui/heatmap-chart-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { chartsMatrix } from '@repo/design-system/ui/native/styles/charts-matrix';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  ...UiHeatmapChartOptions.heatmapMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

function step(index: number, action: string, count: number) {
  if (count <= 0) {
    return -1;
  }
  if (action === 'decrement') {
    return index <= 0 ? 0 : index - 1;
  }
  return Math.min(count - 1, index + 1);
}

function accessibilityValueText(
  status: 'ready' | 'loading',
  loadingLabel: string,
  activeCell: ReturnType<typeof HeatmapChartScene.heatmapScene>['cells'][number] | null,
  totalCells: number,
): string {
  if (status === 'loading') {
    return loadingLabel;
  }
  return activeCell ? HeatmapChartScene.heatmapSummary(activeCell) : `${totalCells} days`;
}

const Chart = Native.component({
  ...UiHeatmapChartOptions.heatmapSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: UiHeatmapChartOptions.heatmapBehavior.init,
  update: {
    Resized: ($, { width, height }) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredCell: ($, { index }) => $.evolve({ hoveredCell: index }),
    HoveredLevel: ($, { level }) => $.evolve({ hoveredLevel: level }),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = HeatmapChartScene.heatmapScene($.props, $.model.width);
      const hit = HeatmapChartScene.heatmapCellAt(scene, x * scene.width, y * scene.height);
      return $.evolve({ hoveredCell: hit === $.model.hoveredCell ? -1 : hit });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = chartsMatrix(t);
    const scene = HeatmapChartScene.heatmapScene(h.props, model.width);
    const activeCell =
      scene.status === 'ready' && model.hoveredCell >= 0
        ? (scene.cells[model.hoveredCell] ?? null)
        : null;
    const tipLeft = activeCell
      ? Math.max(8, Math.min(scene.width - 160, activeCell.x + activeCell.size / 2 - 72))
      : 0;
    const tipTop = activeCell ? Math.max(0, activeCell.y - 50) : 0;

    return h.view.style(s.root.view).children(
      scene.status === 'loading' &&
        h.view
          .style(s.loadingBadge.view)
          .prop('accessible', true)
          .prop('accessibilityRole', 'text')
          .prop('accessibilityLabel', scene.loadingLabel)
          .children(
            h.view.style(s.loadingDot.view),
            h.text.style(s.loadingText.text).children(scene.loadingLabel),
          ),
      h.view
        .style({ ...s.plot.view, height: scene.height })
        .on('layout', ({ layout }) =>
          Message.Resized({ width: layout.width, height: layout.height }),
        )
        .children(
          ChartSvg.chartSurface
            .key('heatmap-svg')
            .style(fill)
            .prop('minX', 0)
            .prop('minY', 0)
            .prop('vbWidth', scene.width)
            .prop('vbHeight', scene.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              ...scene.xTicks.map((tick) =>
                ChartSvg.chartText(tick.x, 12, tick.label, t.fgMuted, 'start', 10),
              ),
              ...scene.yTicks.map((tick) =>
                ChartSvg.chartText(0, tick.y + 3, tick.label, t.fgMuted, 'start', 10),
              ),
              ...scene.separators.flatMap((sep, idx) => [
                ChartSvg.chartPath
                  .key(`sep-${idx}`)
                  .prop('d', `M${sep.x},${sep.y1} V${sep.y2}`)
                  .prop('fill', 'none')
                  .prop('stroke', t.line)
                  .prop('strokeWidth', 1)
                  .prop('strokeDasharray', sep.dashed ? [3, 3] : []),
                ...(sep.label
                  ? [ChartSvg.chartText(sep.x + 4, 12, sep.label, t.fgMuted, 'start', 10, '600')]
                  : []),
              ]),
              ...scene.cells.map((cell) => {
                const vis = HeatmapChartScene.heatmapCellVisual(
                  scene,
                  cell,
                  model.hoveredCell,
                  model.hoveredLevel,
                );
                const scaled = cell.size * vis.scale;
                const delta = (scaled - cell.size) / 2;
                return ChartSvg.chartPath
                  .key(`cell-${cell.index}`)
                  .prop(
                    'd',
                    HeatmapChartScene.roundRectPath(
                      cell.x - delta,
                      cell.y - delta,
                      scaled,
                      scaled,
                      cell.radius,
                    ),
                  )
                  .prop('fill', ChartSvg.themePaint(t, cell.color))
                  .prop('fillOpacity', vis.opacity)
                  .prop('stroke', vis.active ? t.fg : t.line)
                  .prop('strokeWidth', vis.active ? 1.2 : 0.5);
              }),
            ),
          activeCell &&
            h.view
              .key('tooltip')
              .style({ ...s.tooltipBox.view, left: tipLeft, top: tipTop })
              .children(
                h.view.style(s.tooltipPanel.view).children(
                  h.text.style(s.tooltipTitle.text).children(activeCell.dateLabel),
                  h.view.style(s.tooltipRow.view).children(
                    h.view.style(s.tooltipName.view).children(
                      h.view.style({
                        ...s.tooltipDot.view,
                        backgroundColor: ChartSvg.themePaint(h.reads.theme, activeCell.color),
                      }),
                      h.text.style(s.tooltipLabel.text).children('Activity'),
                    ),
                    h.text.style(s.tooltipValue.text).children(String(activeCell.count)),
                  ),
                ),
              ),
          h.view
            .key('touch')
            .ref(ChartTouch.chartTouchSurface)
            .style(fill)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', h.props.title)
            .prop('accessibilityValue', {
              text: accessibilityValueText(
                scene.status,
                scene.loadingLabel,
                activeCell,
                scene.cells.length,
              ),
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) =>
              scene.status === 'loading'
                ? Message.HoveredCell({ index: -1 })
                : Message.HoveredCell({
                    index: step(model.hoveredCell, actionName, scene.cells.length),
                  }),
            )
            .on('pointerMove', ({ offsetX, offsetY }) =>
              Message.HoveredCell({
                index: HeatmapChartScene.heatmapCellAt(scene, offsetX, offsetY),
              }),
            )
            .on('pointerLeave', Message.HoveredCell({ index: -1 })),
        ),
      h.props.showLegend &&
        h.view.style(s.heatmapLegend.view).children(
          h.text.style(s.tickText.text).children('Less'),
          ...scene.palette.map((swatch, level) =>
            h.view
              .key(`legend-${level}`)
              .style({
                ...s.heatmapLegendSwatch.view,
                backgroundColor: ChartSvg.themePaint(h.reads.theme, swatch),
                ...(model.hoveredLevel === level ? s.heatmapLegendActive.view : {}),
              })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Intensity level ${level}`)
              .prop('accessibilityState', { selected: model.hoveredLevel === level })
              .on(
                'press',
                Message.HoveredLevel({ level: model.hoveredLevel === level ? null : level }),
              ),
          ),
          h.text.style(s.tickText.text).children('More'),
        ),
    );
  },
});

/**
 * Activity heatmap chart with Fabric-safe SVG cells, tap/pointer inspection,
 * quarter/periodic separators, intensity legend filtering, and loading skeleton.
 * @public
 */
export function heatmapChart<M>(h: ThemedH<M>, options: HeatmapChartOptions) {
  return Chart(h, { key: options.title, props: UiHeatmapChartOptions.heatmapProps(options) });
}
