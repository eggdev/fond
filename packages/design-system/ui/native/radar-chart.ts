import * as Native from '@effect/ui-native/Native';
import type { RadarChartOptions } from '@repo/design-system/ui/chart-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import * as RadarPlot from '@repo/design-system/ui/native/internal/radar-plot';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as RadarChart from '@repo/design-system/ui/radar-chart';
import type { RadarChartGeometry } from '@repo/design-system/ui/radar-chart';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { TrendingUp } from 'lucide';

const Message = UiSchema.TaggedEnum({
  ...RadarChart.radarMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

type Inspect = { readonly index: number; readonly x: number; readonly y: number };

function plot(h: ThemedH<typeof Message.Type>, scene: RadarChartGeometry, model: Inspect) {
  const t = h.reads.theme;
  const tip = RadarChart.radarTooltip(scene, model.index);
  const summary = scene.data.map((_, index) => RadarChart.radarSummary(scene, index)).join('; ');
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
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
        .prop('vbWidth', scene.width)
        .prop('vbHeight', scene.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(RadarPlot.radarShapes(scene, t, tip)),
      RadarPlot.radarLegendView(h, scene),
      h.view
        .ref(ChartTouch.chartTouchSurface)
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
        .prop('accessible', true)
        .prop('accessibilityRole', 'adjustable')
        .prop('accessibilityLabel', scene.title)
        .prop('accessibilityValue', {
          text: model.index >= 0 ? RadarChart.radarSummary(scene, model.index) : summary,
        })
        .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
        .on('press', ({ x, y }) => Message.Touched({ x, y }))
        .on('accessibilityAction', ({ actionName }) => {
          const step = RadarChart.radarKeyStep(
            scene,
            model.index,
            actionName === 'decrement' ? 'ArrowLeft' : 'ArrowRight',
          );
          return step ? Message.Hover(step) : undefined;
        })
        .on('pointerMove', ({ offsetX, offsetY }) =>
          Message.Hover(RadarChart.radarHover(scene, offsetX, offsetY)),
        )
        .on('pointerLeave', Message.Hover({ index: -1, x: 0, y: 0 })),
      tip && RadarPlot.radarTooltipView(h, scene, tip, model),
    );
}

const text = { fontFamily: NativeTokens.nativeMetrics.fontFamily, fontSize: 14 } as const;
const Chart = Native.component({
  ...RadarChart.radarSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  ...RadarChart.radarBehavior,
  update: {
    ...RadarChart.radarBehavior.update,
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = RadarChart.radarChartGeometry($.props.name, $.props);
      return $.evolve(RadarChart.radarHover(scene, x * scene.width, y * scene.height));
    },
  },
  view: (h, model) => {
    const scene = RadarChart.radarChartGeometry(h.props.name, h.props);
    const { variant } = scene;
    const t = h.reads.theme;
    return NativeCard.card(h).children(
      NativeCard.cardHeader(h)
        .style({ alignItems: 'center', ...(variant.headerGap && { paddingBottom: 16 }) })
        .children(
          NativeCard.cardTitle(h).children(scene.title),
          NativeCard.cardDescription(h).children('Showing total visitors for the last 6 months'),
        ),
      NativeCard.cardContent(h)
        .style(variant.flush ? { paddingBottom: 0 } : {})
        .children(plot(h, scene, model)),
      NativeCard.cardFooter(h)
        .style({
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          ...(variant.footerGap && { paddingTop: 16 }),
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              h.text
                .style({ ...text, lineHeight: 14, fontWeight: '500', color: t.fg })
                .children('Trending up by 5.2% this month'),
              variant.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.text
            .style({ ...text, lineHeight: 14, color: t.fgMuted })
            .children('January - June 2024'),
        ),
    );
  },
});
export function radarChart<M>(h: ThemedH<M>, options: RadarChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
