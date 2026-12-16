import * as Native from '@effect/ui-native/Native';
import type { RadialChartOptions } from '@repo/design-system/ui/chart-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import * as RadialPlot from '@repo/design-system/ui/native/internal/radial-plot';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as RadialChart from '@repo/design-system/ui/radial-chart';
import * as UiRadialChartGeometry from '@repo/design-system/ui/radial-chart-geometry';
import type { RadialChartGeometry } from '@repo/design-system/ui/radial-chart-geometry';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { TrendingUp } from 'lucide';

const Message = UiSchema.TaggedEnum({
  ...RadialChart.radialMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

type Inspect = { readonly index: number; readonly x: number; readonly y: number };
const frame = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

function plot(h: ThemedH<typeof Message.Type>, scene: RadialChartGeometry, model: Inspect) {
  const t = h.reads.theme;
  const tip = UiRadialChartGeometry.radialTooltip(scene, model.index);
  const summary = UiRadialChartGeometry.radialSummary(scene);
  const interactive = scene.variant.tooltip !== undefined;
  return h.view
    .style({
      position: 'relative',
      width: scene.width,
      maxWidth: '100%',
      aspectRatio: 1,
      alignSelf: 'center',
    })
    .children(
      ChartSvg.chartSurface
        .style(frame)
        .prop('vbWidth', scene.width)
        .prop('vbHeight', scene.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(RadialPlot.radialShapes(scene, t)),
      interactive
        ? h.view
            .ref(ChartTouch.chartTouchSurface)
            .style(frame)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', scene.title)
            .prop('accessibilityValue', {
              text: tip ? tip.rows.map((row) => `${row.label} ${row.value}`).join(', ') : summary,
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) => {
              const step = UiRadialChartGeometry.radialKeyStep(
                scene,
                model.index,
                actionName === 'decrement' ? 'ArrowLeft' : 'ArrowRight',
              );
              return step ? Message.Hover(step) : undefined;
            })
            .on('pointerMove', ({ offsetX, offsetY }) =>
              Message.Hover(UiRadialChartGeometry.radialHover(scene, offsetX, offsetY)),
            )
            .on('pointerLeave', Message.Hover({ index: -1, x: 0, y: 0 }))
        : h.view
            .style(frame)
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop('accessibilityLabel', `${scene.title}. ${summary}`),
      tip && RadialPlot.radialTooltipView(h, scene, tip, model),
    );
}

const text = { fontFamily: NativeTokens.nativeMetrics.fontFamily, fontSize: 14 } as const;
const Chart = Native.component({
  ...RadialChart.radialSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  ...RadialChart.radialBehavior,
  update: {
    ...RadialChart.radialBehavior.update,
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = UiRadialChartGeometry.radialChartGeometry($.props.name, $.props);
      return $.evolve(UiRadialChartGeometry.radialHover(scene, x * scene.width, y * scene.height));
    },
  },
  view: (h, model) => {
    const scene = UiRadialChartGeometry.radialChartGeometry(h.props.name, h.props);
    const t = h.reads.theme;
    return NativeCard.card(h).children(
      NativeCard.cardHeader(h)
        .style({ alignItems: 'center', paddingBottom: 0 })
        .children(
          NativeCard.cardTitle(h).children(scene.title),
          NativeCard.cardDescription(h).children('January - June 2024'),
        ),
      NativeCard.cardContent(h)
        .style({ paddingBottom: 0, ...(scene.variant.centered && { justifyContent: 'center' }) })
        .children(plot(h, scene, model)),
      NativeCard.cardFooter(h)
        .style({ flexDirection: 'column', alignItems: 'center', gap: 8 })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              h.text
                .style({ ...text, lineHeight: 14, fontWeight: '500', color: t.fg })
                .children('Trending up by 5.2% this month'),
              scene.variant.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.text
            .style({ ...text, lineHeight: 14, color: t.fgMuted })
            .children('Showing total visitors for the last 6 months'),
        ),
    );
  },
});
export function radialChart<M>(h: ThemedH<M>, options: RadialChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
