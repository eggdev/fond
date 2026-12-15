import type { HeatmapChartOptions } from '@repo/design-system/ui/heatmap-chart-options';
import * as UiHeatmapChartOptions from '@repo/design-system/ui/heatmap-chart-options';
import * as HeatmapChartScene from '@repo/design-system/ui/heatmap-chart-scene';
import { chartsMatrix as styles } from '@repo/design-system/ui/styles/charts-matrix';
import { chartsMatrixWeb as web } from '@repo/design-system/ui/web/internal/charts-matrix.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

type Msg = typeof UiHeatmapChartOptions.HeatmapMessage.Type;

const trackPlot = Mount.makeStream(
  'DesignSystemHeatmapPlot',
  { args: { title: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<Msg>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () =>
          Queue.offerUnsafe(
            queue,
            UiHeatmapChartOptions.HeatmapMessage.Resized({
              width: node.clientWidth,
              height: node.clientHeight,
            }),
          );
        const observer = new ResizeObserver(report);
        observer.observe(node);
        report();
        yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
        yield* Stream.runDrain(changes);
      }),
    ),
);

function nextCell(current: number, key: string, count: number): number {
  if (count <= 0) {
    return -1;
  }
  if (key === 'Escape') {
    return -1;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return count - 1;
  }
  if (key === 'ArrowRight') {
    return current < 0 ? 0 : Math.min(count - 1, current + 7);
  }
  if (key === 'ArrowLeft') {
    return current < 0 ? count - 1 : Math.max(0, current - 7);
  }
  if (key === 'ArrowDown') {
    return current < 0 ? 0 : Math.min(count - 1, current + 1);
  }
  if (key === 'ArrowUp') {
    return current < 0 ? count - 1 : Math.max(0, current - 1);
  }
  return current;
}

const Chart = Html.component(UiHeatmapChartOptions.heatmapSpec).make({
  init: UiHeatmapChartOptions.heatmapBehavior.init,
  update: {
    Resized: ($, { width, height }) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredCell: ($, { index }) => $.evolve({ hoveredCell: index }),
    HoveredLevel: ($, { level }) => $.evolve({ hoveredLevel: level }),
  },
  view: (h, model) => {
    const scene = HeatmapChartScene.heatmapScene(h.props, model.width);
    const activeCell =
      scene.status === 'ready' && model.hoveredCell >= 0
        ? (scene.cells[model.hoveredCell] ?? null)
        : null;
    const tooltipLeft = activeCell
      ? Math.max(8, Math.min(scene.width - 176, activeCell.x + activeCell.size / 2 - 80))
      : 0;
    const tooltipTop = activeCell ? Math.max(0, activeCell.y - 54) : 0;

    return h.div
      .class(stylex.props(styles.root).className)
      .attrs({ role: 'region', 'aria-label': h.props.title })
      .children(
        scene.status === 'loading' &&
          h.div
            .class(stylex.props(styles.loadingBadge).className)
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .children(
              h.span.class(stylex.props(styles.loadingDot).className),
              h.span.class(stylex.props(styles.loadingText).className).children(scene.loadingLabel),
            ),
        h.div
          .class(stylex.props(styles.plot, web.interactive).className)
          .attrs({
            tabindex: '0',
            role: 'img',
            'aria-label': activeCell
              ? `${h.props.title}. ${HeatmapChartScene.heatmapSummary(activeCell)}`
              : h.props.title,
          })
          .onMount(trackPlot({ title: h.props.title }))
          .on('pointerleave', UiHeatmapChartOptions.HeatmapMessage.HoveredCell({ index: -1 }))
          .on('blur', UiHeatmapChartOptions.HeatmapMessage.HoveredCell({ index: -1 }))
          .on('keydown', (e) => {
            if (scene.status === 'loading') {
              return;
            }
            const next = nextCell(model.hoveredCell, e.key, scene.cells.length);
            return next === model.hoveredCell
              ? undefined
              : UiHeatmapChartOptions.HeatmapMessage.HoveredCell({ index: next });
          })
          .children(
            h.svg
              .class(stylex.props(web.svg).className)
              .attrs({
                viewBox: `0 0 ${scene.width} ${scene.height}`,
                'aria-hidden': 'true',
              })
              .children(
                // Month labels
                ...scene.xTicks.map((tick) =>
                  h.svgText
                    .key(`x-${tick.label}-${tick.x}`)
                    .attrs({
                      x: String(tick.x),
                      y: '12',
                      fill: 'var(--fg-muted)',
                      'font-size': '11',
                    })
                    .children(tick.label),
                ),
                // Day labels
                ...scene.yTicks.map((tick) =>
                  h.svgText
                    .key(`y-${tick.label}`)
                    .attrs({
                      x: '0',
                      y: String(tick.y + 3.5),
                      fill: 'var(--fg-muted)',
                      'font-size': '10',
                    })
                    .children(tick.label),
                ),
                // Separators
                ...scene.separators.flatMap((sep, idx) => [
                  h.line.key(`sep-${idx}`).attrs({
                    x1: String(sep.x),
                    y1: String(sep.y1),
                    x2: String(sep.x),
                    y2: String(sep.y2),
                    stroke: 'var(--line)',
                    'stroke-width': '1',
                    ...(sep.dashed ? { 'stroke-dasharray': '3 3' } : {}),
                  }),
                  ...(sep.label
                    ? [
                        h.svgText
                          .key(`sep-lbl-${idx}`)
                          .attrs({
                            x: String(sep.x + 4),
                            y: '12',
                            fill: 'var(--fg-muted)',
                            'font-size': '10',
                            'font-weight': '600',
                          })
                          .children(sep.label),
                      ]
                    : []),
                ]),
                // Heatmap cells
                ...scene.cells.map((cell) => {
                  const vis = HeatmapChartScene.heatmapCellVisual(
                    scene,
                    cell,
                    model.hoveredCell,
                    model.hoveredLevel,
                  );
                  return h.path
                    .key(`cell-${cell.index}`)
                    .class(
                      stylex.props(web.cell, scene.status === 'loading' && web.skeletonCell)
                        .className,
                    )
                    .attrs({
                      d: HeatmapChartScene.roundRectPath(
                        cell.x,
                        cell.y,
                        cell.size,
                        cell.size,
                        cell.radius,
                      ),
                      fill: cell.color,
                      opacity: String(vis.opacity),
                      'data-cell': String(cell.index),
                      'data-level': String(cell.level),
                      ...(vis.active
                        ? { stroke: 'var(--fg)', 'stroke-width': '1' }
                        : { stroke: 'var(--line)', 'stroke-width': '0.5' }),
                    })
                    .style(vis.scale === 1 ? {} : { transform: `scale(${vis.scale})` })
                    .on(
                      'pointerenter',
                      scene.status === 'ready'
                        ? UiHeatmapChartOptions.HeatmapMessage.HoveredCell({ index: cell.index })
                        : UiHeatmapChartOptions.HeatmapMessage.HoveredCell({ index: -1 }),
                    )
                    .on(
                      'click',
                      scene.status === 'ready'
                        ? UiHeatmapChartOptions.HeatmapMessage.HoveredCell({
                            index: model.hoveredCell === cell.index ? -1 : cell.index,
                          })
                        : UiHeatmapChartOptions.HeatmapMessage.HoveredCell({ index: -1 }),
                    );
                }),
              ),
            activeCell &&
              h.div
                .class(stylex.props(styles.tooltipBox, web.tooltipBox).className)
                .style({ left: `${tooltipLeft}px`, top: `${tooltipTop}px` })
                .children(
                  h.div
                    .class(stylex.props(styles.tooltipPanel).className)
                    .children(
                      h.div
                        .class(stylex.props(styles.tooltipTitle, web.nowrap).className)
                        .children(activeCell.dateLabel),
                      h.div
                        .class(stylex.props(styles.tooltipRow).className)
                        .children(
                          h.div
                            .class(stylex.props(styles.tooltipName).className)
                            .children(
                              h.span
                                .class(stylex.props(styles.tooltipDot).className)
                                .style({ backgroundColor: activeCell.color }),
                              h.span
                                .class(stylex.props(styles.tooltipLabel).className)
                                .children('Activity'),
                            ),
                          h.span
                            .class(stylex.props(styles.tooltipValue, web.tabular).className)
                            .children(String(activeCell.count)),
                        ),
                    ),
                ),
          ),
        h.props.showLegend &&
          h.div
            .class(stylex.props(styles.heatmapLegend).className)
            .attrs({ role: 'list', 'aria-label': 'Activity intensity legend' })
            .children(
              h.span.class(stylex.props(styles.tickText).className).children('Less'),
              ...scene.palette.map((swatch, level) =>
                h.div
                  .key(`legend-${level}`)
                  .class(
                    stylex.props(
                      styles.heatmapLegendSwatch,
                      web.swatch,
                      model.hoveredLevel === level && styles.heatmapLegendActive,
                    ).className,
                  )
                  .style({ backgroundColor: swatch })
                  .attrs({
                    role: 'listitem',
                    tabindex: '0',
                    'aria-label': `Intensity level ${level}`,
                    'data-legend-level': String(level),
                  })
                  .on('pointerenter', UiHeatmapChartOptions.HeatmapMessage.HoveredLevel({ level }))
                  .on(
                    'pointerleave',
                    UiHeatmapChartOptions.HeatmapMessage.HoveredLevel({ level: null }),
                  )
                  .on('focus', UiHeatmapChartOptions.HeatmapMessage.HoveredLevel({ level }))
                  .on('blur', UiHeatmapChartOptions.HeatmapMessage.HoveredLevel({ level: null })),
              ),
              h.span.class(stylex.props(styles.tickText).className).children('More'),
            ),
      );
  },
});

/**
 * Activity heatmap chart with cell hover/focus/press inspection, quarter/periodic
 * separators, intensity legend filtering, and loading skeleton state.
 * @public
 */
export function heatmapChart<M>(h: Html.H<M>, options: HeatmapChartOptions) {
  return Chart(h, { key: options.title, props: UiHeatmapChartOptions.heatmapProps(options) });
}
