import type { RadarChartOptions } from '@repo/design-system/ui/chart-options';
import * as RadarChart from '@repo/design-system/ui/radar-chart';
import { card } from '@repo/design-system/ui/styles/card';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import * as RadarPlot from '@repo/design-system/ui/web/internal/radar-plot';
import * as RadarPointer from '@repo/design-system/ui/web/internal/radar-pointer';
import { radar } from '@repo/design-system/ui/web/internal/radar-styles';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { TrendingUp } from 'lucide';

const Chart = Html.component(RadarChart.radarSpec).make({
  ...RadarChart.radarBehavior,
  view: (h, model) => {
    const scene = RadarChart.radarChartGeometry(h.props.name, h.props);
    const { variant } = scene;
    return WebCard.card(h).children(
      h.div
        .class(
          stylex.props(card.header, radar.header, variant.headerGap && radar.headerGap).className,
        )
        .children(
          WebCard.cardTitle(h).children(scene.title),
          WebCard.cardDescription(h).children('Showing total visitors for the last 6 months'),
        ),
      h.div.class(stylex.props(card.content, variant.flush && radar.flush).className).children(
        h.div
          .class(stylex.props(radar.plot).className)
          .onMount(RadarPointer.trackRadar(h.props))
          .children(
            RadarPlot.radarSvg(h, scene, model),
            RadarPlot.radarLegend(h, scene),
            RadarPlot.radarTooltipCard(h, scene, model),
          ),
      ),
      h.div
        .class(
          stylex.props(card.footer, radar.footer, variant.footerGap && radar.footerGap).className,
        )
        .children(
          h.div
            .class(stylex.props(radar.trend).className)
            .children(
              'Trending up by 5.2% this month',
              variant.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.div.class(stylex.props(radar.note).className).children('January - June 2024'),
        ),
    );
  },
});
export function radarChart<M>(h: Html.H<M>, options: RadarChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
