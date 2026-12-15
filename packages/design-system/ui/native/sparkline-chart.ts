import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { chartsFinance } from '@repo/design-system/ui/native/styles/charts-finance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SparklineChartOptions } from '@repo/design-system/ui/sparkline-chart-options';
import * as SparklineChartScene from '@repo/design-system/ui/sparkline-chart-scene';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const roundCap = 1;

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M${x.toFixed(1)},${y.toFixed(1)} h${w.toFixed(1)} v${h.toFixed(1)} h${(-w).toFixed(1)} Z`;
}

function circlePath(cx: number, cy: number, r: number): string {
  return `M ${(cx - r).toFixed(1)},${cy.toFixed(1)} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

function stepIndex(index: number | null, action: string, count: number): number {
  if (count === 0) {
    return 0;
  }
  const current = index ?? -1;
  if (action === 'decrement') {
    return current <= 0 ? 0 : current - 1;
  }
  return Math.min(count - 1, current + 1);
}

/** Native Fabric-safe inline sparkline supporting line, area, and bar variants with hover sync. */
export function sparklineChart<M>(h: ThemedH<M>, options: SparklineChartOptions<M>) {
  const t = h.reads.theme;
  const s = chartsFinance(t);
  const scene = SparklineChartScene.sparklineScene(options, 0);
  const hoveredIndex = options.hoveredIndex ?? null;
  const active =
    hoveredIndex !== null && hoveredIndex >= 0 ? (scene.points[hoveredIndex] ?? null) : null;
  const areaGrad = `spark-area-${options.title.replaceAll(/\s+/gu, '-')}`;
  const fadeGrad = `spark-fade-${options.title.replaceAll(/\s+/gu, '-')}`;
  const fillOpacity = options.fillOpacity ?? 0.15;

  return h.view.style(s.sparkWrap.view).children(
    h.view
      .style(s.sparkHeader.view)
      .children(
        h.text.style(s.sparkTitle.text).children(options.title),
        h.text.style(s.sparkValue.text).children(active ? String(active.value) : scene.latestLabel),
      ),
    h.view.style({ ...s.sparkPlot.view, height: scene.height }).children(
      ChartSvg.chartSurface
        .key('svg')
        .style(fill)
        .prop('vbWidth', scene.width)
        .prop('vbHeight', scene.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(
          ChartSvg.chartDefs.children(
            ChartSvg.chartGradient(areaGrad, false, [
              [0, scene.color, 0.35],
              [1, scene.color, 0],
            ]),
            ChartSvg.chartGradient(fadeGrad, true, [
              [0, scene.color, 0],
              [0.15, scene.color, 1],
              [0.85, scene.color, 1],
              [1, scene.color, 0],
            ]),
          ),
          ...(options.kind === 'bar'
            ? scene.points.map((pt) =>
                ChartSvg.chartPath
                  .key(`bar-${pt.index}`)
                  .prop('d', rectPath(pt.barX, pt.y, pt.barWidth, pt.barHeight))
                  .prop('fill', scene.color)
                  .prop('fillOpacity', active && active.index !== pt.index ? 0.35 : 1),
              )
            : [
                ...(options.kind === 'area' && scene.areaPath
                  ? [
                      ChartSvg.chartPath
                        .key('area')
                        .prop('d', scene.areaPath)
                        .prop(
                          'fill',
                          options.fillStyle === 'solid' ? scene.color : `url(#${areaGrad})`,
                        )
                        .prop('fillOpacity', options.fillStyle === 'solid' ? fillOpacity : 1),
                    ]
                  : []),
                ...(scene.linePath
                  ? [
                      ChartSvg.chartPath
                        .key('line')
                        .prop('d', scene.linePath)
                        .prop('fill', 'none')
                        .prop('stroke', options.edgeFade ? `url(#${fadeGrad})` : scene.color)
                        .prop('strokeWidth', 2)
                        .prop('strokeLinecap', roundCap),
                    ]
                  : []),
              ]),
          ...(options.endDot && scene.endPoint
            ? [
                ChartSvg.chartPath
                  .key('end-dot')
                  .prop('d', circlePath(scene.endPoint.x, scene.endPoint.y, 3.5))
                  .prop('fill', scene.color),
              ]
            : []),
          ...(active
            ? [
                ChartSvg.chartPath
                  .key('crosshair')
                  .prop('d', `M${active.x.toFixed(1)},0 V${scene.height.toFixed(1)}`)
                  .prop('fill', 'none')
                  .prop('stroke', t.fgMuted)
                  .prop('strokeWidth', 1)
                  .prop('strokeDasharray', [2, 2]),
                ChartSvg.chartPath
                  .key('active-dot')
                  .prop('d', circlePath(active.x, active.y, 3.5))
                  .prop('fill', scene.color),
              ]
            : []),
        ),
      h.view
        .key('touch')
        .style(fill)
        .prop('accessible', true)
        .prop('accessibilityRole', 'adjustable')
        .prop('accessibilityLabel', options.title)
        .prop('accessibilityValue', {
          text: active ? SparklineChartScene.sparklinePointSummary(active) : scene.summary,
        })
        .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
        .on('accessibilityAction', ({ actionName }) =>
          options.onHoverChange?.(stepIndex(hoveredIndex, actionName, scene.points.length)),
        )
        .on('pointerMove', ({ offsetX }) => {
          const idx = SparklineChartScene.sparklineIndexAt(scene, offsetX);
          return options.onHoverChange?.(idx >= 0 ? idx : null);
        })
        .on('pointerLeave', () => options.onHoverChange?.(null)),
    ),
  );
}
