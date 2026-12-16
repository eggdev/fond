import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { chartsFinance } from '@repo/design-system/ui/native/styles/charts-finance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { StatFlowChartOptions } from '@repo/design-system/ui/stat-flow-chart-options';
import * as StatFlowChartScene from '@repo/design-system/ui/stat-flow-chart-scene';

const roundCap = 1;

/** Native Fabric-safe KPI metric card with delta badge and inline mini sparkline. */
export function statFlowChart<M>(h: ThemedH<M>, options: StatFlowChartOptions) {
  const s = chartsFinance(h.reads.theme);
  const scene = StatFlowChartScene.statFlowScene(options);
  const gradName = `stat-spark-${options.label.replaceAll(/\s+/gu, '-')}`;
  const accessibilityLabel = scene.deltaLabel
    ? `${options.label}: ${scene.fullText} (${scene.deltaLabel})`
    : `${options.label}: ${scene.fullText}`;

  return h.view
    .style(s.statCard.view)
    .prop('accessible', true)
    .prop('accessibilityRole', 'summary')
    .prop('accessibilityLabel', accessibilityLabel)
    .children(
      h.view.style(s.statTop.view).children(
        h.text.style(s.statLabel.text).children(options.label),
        ...(scene.deltaLabel
          ? [
              h.view
                .style({
                  ...s.statDelta.view,
                  ...(scene.deltaDown ? s.statDeltaDown.view : {}),
                })
                .children(
                  h.text
                    .style({
                      ...s.statDeltaText.text,
                      ...(scene.deltaDown ? s.statDeltaDownText.text : {}),
                    })
                    .children(scene.deltaLabel),
                ),
            ]
          : []),
      ),
      h.view.style(s.statValueRow.view).children(
        ...(options.icon ? [h.text.style(s.statIcon.text).children(options.icon)] : []),
        h.text
          .style({
            ...s.statValue.text,
            ...(options.emphasized ? s.statValueEmphasized.text : {}),
          })
          .children(scene.formattedValue),
        ...(options.suffix ? [h.text.style(s.statSuffix.text).children(options.suffix)] : []),
      ),
      ...(scene.hasSparkline
        ? [
            h.view
              .style({ ...s.statSpark.view, height: StatFlowChartScene.statFlowSparkHeight })
              .children(
                ChartSvg.chartSurface
                  .key('spark')
                  .style({ width: '100%', height: StatFlowChartScene.statFlowSparkHeight })
                  .prop('vbWidth', StatFlowChartScene.statFlowSparkWidth)
                  .prop('vbHeight', StatFlowChartScene.statFlowSparkHeight)
                  .prop('bbWidth', '100%')
                  .prop('bbHeight', '100%')
                  .children(
                    ChartSvg.chartDefs.children(
                      ChartSvg.chartGradient(gradName, false, [
                        [0, scene.sparkColor, 0.3],
                        [1, scene.sparkColor, 0],
                      ]),
                    ),
                    ChartSvg.chartPath
                      .key('area')
                      .prop('d', scene.sparkAreaPath)
                      .prop('fill', `url(#${gradName})`),
                    ChartSvg.chartPath
                      .key('line')
                      .prop('d', scene.sparkLinePath)
                      .prop('fill', 'none')
                      .prop('stroke', scene.sparkColor)
                      .prop('strokeWidth', 2)
                      .prop('strokeLinecap', roundCap),
                  ),
              ),
          ]
        : []),
    );
}
