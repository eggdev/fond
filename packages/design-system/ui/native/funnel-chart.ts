import * as Native from '@effect/ui-native/Native';
import type { FunnelChartOptions } from '@repo/design-system/ui/funnel-chart-options';
import * as UiFunnelChartOptions from '@repo/design-system/ui/funnel-chart-options';
import * as FunnelChartScene from '@repo/design-system/ui/funnel-chart-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { chartsMatrix } from '@repo/design-system/ui/native/styles/charts-matrix';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  ...UiFunnelChartOptions.funnelMessages,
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
  ...UiFunnelChartOptions.funnelSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: UiFunnelChartOptions.funnelBehavior.init,
  update: {
    Resized: ($, { width, height }) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredStage: ($, { index }) => $.evolve({ hoveredStage: index }),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = FunnelChartScene.funnelScene($.props, $.model.width);
      const hit = FunnelChartScene.funnelStageAt(scene, x * scene.width, y * scene.height);
      return $.evolve({ hoveredStage: hit === $.model.hoveredStage ? -1 : hit });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = chartsMatrix(t);
    const scene = FunnelChartScene.funnelScene(h.props, model.width);
    const active = model.hoveredStage >= 0 ? (scene.stages[model.hoveredStage] ?? null) : null;
    const gradients = scene.stages
      .filter((st) => st.gradient.length > 0)
      .map((st) =>
        ChartSvg.chartGradient(
          `funnel-grad-${st.index}`,
          true,
          st.gradient.map((g) => [g.offset, ChartSvg.themePaint(t, g.color), 1] as const),
        ),
      );

    return h.view.style(s.root.view).children(
      h.view
        .style({ ...s.plot.view, height: scene.height })
        .on('layout', ({ layout }) =>
          Message.Resized({ width: layout.width, height: layout.height }),
        )
        .children(
          ChartSvg.chartSurface
            .key('funnel-svg')
            .style(fill)
            .prop('minX', 0)
            .prop('minY', 0)
            .prop('vbWidth', scene.width)
            .prop('vbHeight', scene.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              ...(gradients.length > 0 ? [ChartSvg.chartDefs.children(...gradients)] : []),
              ...(scene.gridPath.length > 0
                ? [
                    ChartSvg.chartPath
                      .key('grid')
                      .prop('d', scene.gridPath)
                      .prop('fill', 'none')
                      .prop('stroke', t.line)
                      .prop('strokeWidth', 1)
                      .prop('strokeDasharray', [4, 4]),
                  ]
                : []),
              ...scene.stages.flatMap((stage) => {
                const isActive = active?.index === stage.index;
                const dimmed = active !== null && !isActive;
                const fillRef =
                  stage.gradient.length > 0
                    ? `url(#funnel-grad-${stage.index})`
                    : ChartSvg.themePaint(t, stage.color);
                const textX = scene.labelAlign === 'start' ? stage.x + 10 : stage.x + stage.w / 2;
                const anchor = scene.labelAlign === 'start' ? 'start' : 'middle';
                const centerY = stage.y + stage.h / 2;
                return [
                  ChartSvg.chartPath
                    .key(`stage-${stage.index}`)
                    .prop('d', stage.path)
                    .prop('fill', fillRef)
                    .prop('fillOpacity', dimmed ? 0.45 : 0.95)
                    .prop('stroke', isActive ? t.fg : 'none')
                    .prop('strokeWidth', isActive ? 1.5 : 0),
                  ...(stage.stripePath
                    ? [
                        ChartSvg.chartPath
                          .key(`stripe-${stage.index}`)
                          .prop('d', stage.stripePath)
                          .prop('fill', 'none')
                          .prop('stroke', t.bg)
                          .prop('strokeOpacity', 0.24)
                          .prop('strokeWidth', 1),
                      ]
                    : []),
                  ChartSvg.chartText(
                    textX,
                    centerY - 2,
                    stage.displayValue,
                    t.onAccent,
                    anchor,
                    11,
                    '600',
                  ),
                  ChartSvg.chartText(
                    textX,
                    centerY + 12,
                    scene.showPercentage ? `${stage.label} · ${stage.pctOfFirst}%` : stage.label,
                    t.onAccent,
                    anchor,
                    10,
                  ),
                ];
              }),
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
                ? FunnelChartScene.funnelSummary(active)
                : `${scene.stages.length} stages`,
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) =>
              Message.HoveredStage({
                index: step(model.hoveredStage, actionName, scene.stages.length),
              }),
            )
            .on('pointerMove', ({ offsetX, offsetY }) =>
              Message.HoveredStage({
                index: FunnelChartScene.funnelStageAt(scene, offsetX, offsetY),
              }),
            )
            .on('pointerLeave', Message.HoveredStage({ index: -1 })),
        ),
      h.view.style(s.funnelSummaryRow.view).children(
        scene.stages.map((stage) => {
          const isActive = active?.index === stage.index;
          return h.view
            .key(`card-${stage.index}`)
            .style({
              ...s.funnelStageCard.view,
              ...(isActive ? s.funnelStageCardActive.view : {}),
            })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', FunnelChartScene.funnelSummary(stage))
            .prop('accessibilityState', { selected: isActive })
            .on('press', Message.HoveredStage({ index: isActive ? -1 : stage.index }))
            .children(
              h.text.style(s.funnelStageLabel.text).children(stage.label),
              h.text.style(s.funnelStageValue.text).children(stage.displayValue),
              scene.showPercentage &&
                h.text.style(s.funnelStageMeta.text).children(`${stage.pctOfFirst}% conv`),
              stage.index > 0 &&
                h.text.style(s.funnelDropOff.text).children(`-${stage.dropOffPct}% drop`),
            );
        }),
      ),
    );
  },
});

/**
 * Conversion funnel chart with Fabric-safe SVG trapezoids/curves, gradients,
 * diagonal hatch stripes, and stage conversion + drop-off inspection.
 * @public
 */
export function funnelChart<M>(h: ThemedH<M>, options: FunnelChartOptions) {
  return Chart(h, { key: options.title, props: UiFunnelChartOptions.funnelProps(options) });
}
