import type { SparklineChartOptions } from '@repo/design-system/ui/sparkline-chart-options';
import * as SparklineChartScene from '@repo/design-system/ui/sparkline-chart-scene';
import { chartsFinance as styles } from '@repo/design-system/ui/styles/charts-finance';
import { chartsFinanceWeb as webStyles } from '@repo/design-system/ui/web/internal/charts-finance.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

function nextSparkIndex(hoveredIndex: number | null, delta: number, count: number): number {
  if (hoveredIndex === null) {
    return delta > 0 ? 0 : count - 1;
  }
  return Math.max(0, Math.min(count - 1, hoveredIndex + delta));
}

/** Inline line, area, or bar sparkline with tabular-nums readout, hover sync, and keyboard stepping. */
export function sparklineChart<M>(h: Html.H<M>, options: SparklineChartOptions<M>) {
  const scene = SparklineChartScene.sparklineScene(options, 0);
  const hoveredIndex = options.hoveredIndex ?? null;
  const active =
    hoveredIndex !== null && hoveredIndex >= 0 ? (scene.points[hoveredIndex] ?? null) : null;
  const id = h.id(`spark-${options.title}`);
  const areaGradId = `${id}-area`;
  const fadeGradId = `${id}-fade`;
  const fillOpacity = options.fillOpacity ?? 0.15;

  const step = (delta: number): M | undefined => {
    if (!options.onHoverChange || scene.points.length === 0) {
      return undefined;
    }
    const next = nextSparkIndex(hoveredIndex, delta, scene.points.length);
    return options.onHoverChange(next);
  };

  return h.div
    .class(stylex.props(styles.sparkWrap, webStyles.sparkFocus).className)
    .attrs({
      role: 'img',
      tabindex: '0',
      'aria-label': active
        ? `${options.title}. ${SparklineChartScene.sparklinePointSummary(active)}`
        : scene.summary,
      'data-kind': options.kind,
    })
    .on('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        return step(1);
      }
      if (event.key === 'ArrowLeft') {
        return step(-1);
      }
      return event.key === 'Escape' ? options.onHoverChange?.(null) : undefined;
    })
    .children(
      h.div
        .class(stylex.props(styles.sparkHeader).className)
        .children(
          h.span.class(stylex.props(styles.sparkTitle).className).children(options.title),
          h.span
            .class(stylex.props(styles.sparkValue).className)
            .children(active ? String(active.value) : scene.latestLabel),
        ),
      h.div
        .class(stylex.props(styles.sparkPlot).className)
        .style({ height: `${scene.height}px` })
        .children(
          h.svg
            .class(stylex.props(webStyles.svg, webStyles.hit).className)
            .attrs({
              'aria-hidden': 'true',
              viewBox: `0 0 ${scene.width} ${scene.height}`,
            })
            .on('pointerleave', () => options.onHoverChange?.(null))
            .children(
              h.defs.children(
                h.linearGradient
                  .attrs({ id: areaGradId, x1: '0%', x2: '0%', y1: '0%', y2: '100%' })
                  .children(
                    h.stop
                      .attrs({ offset: '0%' })
                      .style({ stopColor: scene.color, stopOpacity: '0.35' }),
                    h.stop
                      .attrs({ offset: '100%' })
                      .style({ stopColor: scene.color, stopOpacity: '0' }),
                  ),
                h.linearGradient
                  .attrs({ id: fadeGradId, x1: '0%', x2: '100%', y1: '0%', y2: '0%' })
                  .children(
                    h.stop
                      .attrs({ offset: '0%' })
                      .style({ stopColor: scene.color, stopOpacity: '0' }),
                    h.stop
                      .attrs({ offset: '15%' })
                      .style({ stopColor: scene.color, stopOpacity: '1' }),
                    h.stop
                      .attrs({ offset: '85%' })
                      .style({ stopColor: scene.color, stopOpacity: '1' }),
                    h.stop
                      .attrs({ offset: '100%' })
                      .style({ stopColor: scene.color, stopOpacity: '0' }),
                  ),
              ),
              ...(options.kind === 'bar'
                ? scene.points.map((pt) =>
                    h.rect.key(`bar-${pt.index}`).attrs({
                      x: String(pt.barX),
                      y: String(pt.y),
                      width: String(pt.barWidth),
                      height: String(pt.barHeight),
                      rx: '1.5',
                      fill: scene.color,
                      opacity: active && active.index !== pt.index ? '0.35' : '1',
                    }),
                  )
                : [
                    ...(options.kind === 'area' && scene.areaPath
                      ? [
                          h.path.key('area').attrs({
                            d: scene.areaPath,
                            fill:
                              options.fillStyle === 'solid' ? scene.color : `url(#${areaGradId})`,
                            ...(options.fillStyle === 'solid'
                              ? { 'fill-opacity': String(fillOpacity) }
                              : {}),
                          }),
                        ]
                      : []),
                    ...(scene.linePath
                      ? [
                          h.path.key('line').attrs({
                            d: scene.linePath,
                            fill: 'none',
                            stroke: options.edgeFade ? `url(#${fadeGradId})` : scene.color,
                            'stroke-width': '2',
                            'stroke-linecap': 'round',
                            'stroke-linejoin': 'round',
                          }),
                        ]
                      : []),
                  ]),
              ...(options.endDot && scene.endPoint
                ? [
                    h.circle.key('end-dot').attrs({
                      cx: String(scene.endPoint.x),
                      cy: String(scene.endPoint.y),
                      r: '3.5',
                      fill: scene.color,
                      stroke: 'var(--surface)',
                      'stroke-width': '1.5',
                    }),
                  ]
                : []),
              ...(active
                ? [
                    h.line.key('crosshair').attrs({
                      x1: String(active.x),
                      y1: '0',
                      x2: String(active.x),
                      y2: String(scene.height),
                      stroke: 'var(--fg-muted)',
                      'stroke-width': '1',
                      'stroke-dasharray': '2,2',
                      opacity: '0.7',
                    }),
                    h.circle.key('active-dot').attrs({
                      cx: String(active.x),
                      cy: String(active.y),
                      r: '3.5',
                      fill: scene.color,
                      stroke: 'var(--surface)',
                      'stroke-width': '1.5',
                    }),
                  ]
                : []),
              ...scene.points.map((pt) =>
                h.rect
                  .key(`hit-${pt.index}`)
                  .attrs({
                    x: String(pt.hitX),
                    y: '0',
                    width: String(pt.hitWidth),
                    height: String(scene.height),
                    fill: 'transparent',
                    'data-spark-row': String(pt.index),
                  })
                  .on('pointerenter', () => options.onHoverChange?.(pt.index))
                  .on('pointerdown', () => options.onHoverChange?.(pt.index)),
              ),
            ),
        ),
    );
}
