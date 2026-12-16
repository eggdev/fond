import type { StatFlowChartOptions } from '@repo/design-system/ui/stat-flow-chart-options';
import * as StatFlowChartScene from '@repo/design-system/ui/stat-flow-chart-scene';
import { chartsFinance as styles } from '@repo/design-system/ui/styles/charts-finance';
import { chartsFinanceWeb as webStyles } from '@repo/design-system/ui/web/internal/charts-finance.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** KPI metric card with tabular-nums value, optional delta badge, and inline mini sparkline. */
export function statFlowChart<M>(h: Html.H<M>, options: StatFlowChartOptions) {
  const scene = StatFlowChartScene.statFlowScene(options);
  const gradId = `${h.id(`stat-${options.label}`)}-spark`;
  const ariaLabel = scene.deltaLabel
    ? `${options.label}: ${scene.fullText} (${scene.deltaLabel})`
    : `${options.label}: ${scene.fullText}`;

  return h.div
    .class(stylex.props(styles.statCard, webStyles.sparkFocus).className)
    .attrs({ role: 'group', tabindex: '0', 'aria-label': ariaLabel })
    .children(
      h.div
        .class(stylex.props(styles.statTop).className)
        .children(
          h.span.class(stylex.props(styles.statLabel).className).children(options.label),
          scene.deltaLabel &&
            h.div
              .class(
                stylex.props(styles.statDelta, scene.deltaDown && styles.statDeltaDown).className,
              )
              .children(
                h.span
                  .class(
                    stylex.props(styles.statDeltaText, scene.deltaDown && styles.statDeltaDownText)
                      .className,
                  )
                  .children(scene.deltaLabel),
              ),
        ),
      h.div
        .class(stylex.props(styles.statValueRow).className)
        .children(
          options.icon &&
            h.span
              .class(stylex.props(styles.statIcon).className)
              .attrs({ 'aria-hidden': 'true' })
              .children(options.icon),
          h.span
            .class(
              stylex.props(styles.statValue, options.emphasized && styles.statValueEmphasized)
                .className,
            )
            .children(scene.formattedValue),
          options.suffix &&
            h.span.class(stylex.props(styles.statSuffix).className).children(options.suffix),
        ),
      scene.hasSparkline &&
        h.div
          .class(stylex.props(styles.statSpark).className)
          .style({ height: `${StatFlowChartScene.statFlowSparkHeight}px` })
          .children(
            h.svg
              .class(stylex.props(webStyles.svg).className)
              .attrs({
                'aria-hidden': 'true',
                viewBox: `0 0 ${StatFlowChartScene.statFlowSparkWidth} ${StatFlowChartScene.statFlowSparkHeight}`,
              })
              .children(
                h.defs.children(
                  h.linearGradient
                    .attrs({ id: gradId, x1: '0%', x2: '0%', y1: '0%', y2: '100%' })
                    .children(
                      h.stop
                        .attrs({ offset: '0%' })
                        .style({ stopColor: scene.sparkColor, stopOpacity: '0.3' }),
                      h.stop
                        .attrs({ offset: '100%' })
                        .style({ stopColor: scene.sparkColor, stopOpacity: '0' }),
                    ),
                ),
                h.path.attrs({ d: scene.sparkAreaPath, fill: `url(#${gradId})` }),
                h.path.attrs({
                  d: scene.sparkLinePath,
                  fill: 'none',
                  stroke: scene.sparkColor,
                  'stroke-width': '2',
                  'stroke-linecap': 'round',
                  'stroke-linejoin': 'round',
                }),
              ),
          ),
    );
}
