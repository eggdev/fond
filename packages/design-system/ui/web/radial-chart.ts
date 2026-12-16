import type { RadialChartOptions } from '@repo/design-system/ui/chart-options';
import * as RadialChart from '@repo/design-system/ui/radial-chart';
import * as RadialChartGeometry from '@repo/design-system/ui/radial-chart-geometry';
import { card } from '@repo/design-system/ui/styles/card';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import * as RadialPlot from '@repo/design-system/ui/web/internal/radial-plot';
import * as RadialPointer from '@repo/design-system/ui/web/internal/radial-pointer';
import { radial } from '@repo/design-system/ui/web/internal/radial-styles';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { TrendingUp } from 'lucide';

const Chart = Html.component(RadialChart.radialSpec).make({
  ...RadialChart.radialBehavior,
  view: (h, model) => {
    const scene = RadialChartGeometry.radialChartGeometry(h.props.name, h.props);
    const { variant } = scene;
    return WebCard.card(h).children(
      h.div
        .class(stylex.props(card.header, radial.header).className)
        .children(
          WebCard.cardTitle(h).children(scene.title),
          WebCard.cardDescription(h).children('January - June 2024'),
        ),
      h.div
        .class(
          stylex.props(card.content, radial.content, variant.centered && radial.centered).className,
        )
        .children(
          h.div
            .class(stylex.props(radial.plot).className)
            .onMount(RadialPointer.trackRadial(h.props))
            .children(
              RadialPlot.radialSvg(h, scene, model),
              RadialPlot.radialTooltipCard(h, scene, model),
            ),
        ),
      h.div
        .class(stylex.props(card.footer, radial.footer).className)
        .children(
          h.div
            .class(stylex.props(radial.trend).className)
            .children(
              'Trending up by 5.2% this month',
              variant.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.div
            .class(stylex.props(radial.note).className)
            .children('Showing total visitors for the last 6 months'),
        ),
    );
  },
});
export function radialChart<M>(h: Html.H<M>, options: RadialChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
