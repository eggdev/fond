import * as Native from '@effect/ui-native/Native';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { chartsMatrix } from '@repo/design-system/ui/native/styles/charts-matrix';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScatterChartOptions } from '@repo/design-system/ui/scatter-chart-options';
import * as UiScatterChartOptions from '@repo/design-system/ui/scatter-chart-options';
import * as ScatterChartScene from '@repo/design-system/ui/scatter-chart-scene';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  ...UiScatterChartOptions.scatterMessages,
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

const Chart = Native.component({
  ...UiScatterChartOptions.scatterSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: UiScatterChartOptions.scatterBehavior.init,
  update: {
    Resized: ($, { width, height }) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredPoint: ($, { index }) => $.evolve({ hoveredPoint: index }),
    HoveredSeries: ($, { index }) => $.evolve({ hoveredSeries: index }),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = ScatterChartScene.scatterScene($.props, $.model.width, $.model.height);
      const px = x * scene.width - scene.margin.left;
      const py = y * scene.height - scene.margin.top;
      const hit = ScatterChartScene.scatterPointAt(scene, px, py);
      return $.evolve({ hoveredPoint: hit === $.model.hoveredPoint ? -1 : hit });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = chartsMatrix(t);
    const scene = ScatterChartScene.scatterScene(h.props, model.width, model.height);
    const active = model.hoveredPoint >= 0 ? (scene.points[model.hoveredPoint] ?? null) : null;
    const tipLeft = active
      ? Math.max(8, Math.min(scene.width - 172, scene.margin.left + active.cx + 10))
      : 0;
    const tipTop = active ? Math.max(4, scene.margin.top + active.cy - 26) : 0;

    return h.view.style(s.root.view).children(
      h.view
        .style({ ...s.plot.view, height: scene.height })
        .on('layout', ({ layout }) =>
          Message.Resized({ width: layout.width, height: layout.height }),
        )
        .children(
          ChartSvg.chartSurface
            .key('scatter-svg')
            .style(fill)
            .prop('minX', -scene.margin.left)
            .prop('minY', -scene.margin.top)
            .prop('vbWidth', scene.width)
            .prop('vbHeight', scene.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              ...(scene.showGrid
                ? [
                    ChartSvg.chartPath
                      .key('grid')
                      .prop(
                        'd',
                        scene.yTicks.map((tk) => `M0,${tk.y} H${scene.innerWidth}`).join(' '),
                      )
                      .prop('fill', 'none')
                      .prop('stroke', t.line)
                      .prop('strokeWidth', 1)
                      .prop('strokeDasharray', [4, 4]),
                  ]
                : []),
              ...scene.yTicks.map((tick) =>
                ChartSvg.chartText(-8, tick.y + 4, tick.label, t.fgMuted, 'end', 10),
              ),
              ...scene.xTicks.map((tick) =>
                ChartSvg.chartText(
                  tick.x,
                  scene.innerHeight + 18,
                  tick.label,
                  t.fgMuted,
                  'middle',
                  10,
                ),
              ),
              ...(active
                ? [
                    ChartSvg.chartPath
                      .key('crosshair')
                      .prop('d', `M${active.cx},0 V${scene.innerHeight}`)
                      .prop('fill', 'none')
                      .prop('stroke', t.lineStrong)
                      .prop('strokeWidth', 1)
                      .prop('strokeDasharray', [3, 3]),
                  ]
                : []),
              ...scene.points.map((pt) => {
                const opacity = ScatterChartScene.scatterPointOpacity(
                  pt,
                  model.hoveredPoint,
                  model.hoveredSeries,
                );
                const isActive = active?.index === pt.index;
                return ChartSvg.chartPath
                  .key(`pt-${pt.index}`)
                  .prop('d', ScatterChartScene.circlePath(pt.cx, pt.cy, isActive ? pt.r + 2 : pt.r))
                  .prop('fill', pt.strokeWidth > 0 ? t.bg : pt.color)
                  .prop('fillOpacity', opacity)
                  .prop('stroke', isActive ? t.fg : pt.color)
                  .prop('strokeOpacity', opacity)
                  .prop('strokeWidth', isActive ? Math.max(2, pt.strokeWidth) : pt.strokeWidth);
              }),
            ),
          active &&
            h.view
              .key('tooltip')
              .style({ ...s.tooltipBox.view, left: tipLeft, top: tipTop })
              .children(
                h.view
                  .style(s.tooltipPanel.view)
                  .children(
                    h.text.style(s.tooltipTitle.text).children(active.fullDateLabel),
                    h.view
                      .style(s.tooltipRow.view)
                      .children(
                        h.view
                          .style(s.tooltipName.view)
                          .children(
                            h.view.style({ ...s.tooltipDot.view, backgroundColor: active.color }),
                            h.text.style(s.tooltipLabel.text).children(active.seriesLabel),
                          ),
                        h.text.style(s.tooltipValue.text).children(active.formattedValue),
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
              text: active
                ? ScatterChartScene.scatterSummary(active)
                : `${scene.points.length} points`,
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) =>
              Message.HoveredPoint({
                index: step(model.hoveredPoint, actionName, scene.points.length),
              }),
            )
            .on('pointerMove', ({ offsetX, offsetY }) =>
              Message.HoveredPoint({
                index: ScatterChartScene.scatterPointAt(
                  scene,
                  offsetX - scene.margin.left,
                  offsetY - scene.margin.top,
                ),
              }),
            )
            .on('pointerLeave', Message.HoveredPoint({ index: -1 })),
        ),
      h.props.legend.length > 0 &&
        h.view.style(s.legendList.view).children(
          h.props.legend.map((item, idx) =>
            h.view
              .key(item.label)
              .style({
                ...s.legendRow.view,
                ...(model.hoveredSeries === idx ? s.legendRowHovered.view : {}),
                ...(model.hoveredSeries !== null && model.hoveredSeries !== idx
                  ? s.legendRowFaded.view
                  : {}),
              })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `${item.label}: ${Format.groupedInteger(item.value)}`)
              .prop('accessibilityState', { selected: model.hoveredSeries === idx })
              .on(
                'press',
                Message.HoveredSeries({ index: model.hoveredSeries === idx ? null : idx }),
              )
              .children(
                h.view.style({ ...s.legendDot.view, backgroundColor: item.color }),
                h.text.style(s.legendLabel.text).children(item.label),
                h.text.style(s.legendValue.text).children(Format.groupedInteger(item.value)),
              ),
          ),
        ),
    );
  },
});

/**
 * Scatter and jitter strip-plot chart with Fabric-safe SVG points, tap/pointer
 * tooltip inspection, screen reader stepping, and interactive series legend.
 * @public
 */
export function scatterChart<M>(h: ThemedH<M>, options: ScatterChartOptions) {
  return Chart(h, { key: options.title, props: UiScatterChartOptions.scatterProps(options) });
}
