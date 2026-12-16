import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import type { ScatterChartOptions } from '@repo/design-system/ui/scatter-chart-options';
import * as UiScatterChartOptions from '@repo/design-system/ui/scatter-chart-options';
import * as ScatterChartScene from '@repo/design-system/ui/scatter-chart-scene';
import { chartsMatrix as styles } from '@repo/design-system/ui/styles/charts-matrix';
import { chartsMatrixWeb as web } from '@repo/design-system/ui/web/internal/charts-matrix.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

type Msg = typeof UiScatterChartOptions.ScatterMessage.Type;

const trackPlot = Mount.makeStream(
  'DesignSystemScatterPlot',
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
            UiScatterChartOptions.ScatterMessage.Resized({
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

function nextPoint(current: number, key: string, count: number): number {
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
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return current < 0 ? 0 : Math.min(count - 1, current + 1);
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return current < 0 ? count - 1 : Math.max(0, current - 1);
  }
  return current;
}

const Chart = Html.component(UiScatterChartOptions.scatterSpec).make({
  init: UiScatterChartOptions.scatterBehavior.init,
  update: {
    Resized: ($, { width, height }) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredPoint: ($, { index }) => $.evolve({ hoveredPoint: index }),
    HoveredSeries: ($, { index }) => $.evolve({ hoveredSeries: index }),
  },
  view: (h, model) => {
    const scene = ScatterChartScene.scatterScene(h.props, model.width, model.height);
    const active = model.hoveredPoint >= 0 ? (scene.points[model.hoveredPoint] ?? null) : null;
    const tipLeft = active
      ? Math.max(8, Math.min(scene.width - 180, scene.margin.left + active.cx + 12))
      : 0;
    const tipTop = active ? Math.max(4, scene.margin.top + active.cy - 28) : 0;

    return h.div
      .class(stylex.props(styles.root).className)
      .attrs({ role: 'region', 'aria-label': h.props.title })
      .children(
        h.div
          .class(stylex.props(styles.plot, web.interactive).className)
          .attrs({
            tabindex: '0',
            role: 'img',
            'aria-label': active
              ? `${h.props.title}. ${ScatterChartScene.scatterSummary(active)}`
              : h.props.title,
          })
          .onMount(trackPlot({ title: h.props.title }))
          .on('pointerleave', UiScatterChartOptions.ScatterMessage.HoveredPoint({ index: -1 }))
          .on('blur', UiScatterChartOptions.ScatterMessage.HoveredPoint({ index: -1 }))
          .on('keydown', (e) => {
            const next = nextPoint(model.hoveredPoint, e.key, scene.points.length);
            return next === model.hoveredPoint
              ? undefined
              : UiScatterChartOptions.ScatterMessage.HoveredPoint({ index: next });
          })
          .children(
            h.svg
              .class(stylex.props(web.svg).className)
              .attrs({
                viewBox: `0 0 ${scene.width} ${scene.height}`,
                'aria-hidden': 'true',
              })
              .children(
                h.g
                  .attrs({ transform: `translate(${scene.margin.left},${scene.margin.top})` })
                  .children(
                    scene.showGrid &&
                      h.path.key('grid').attrs({
                        d: scene.yTicks.map((t) => `M0,${t.y} H${scene.innerWidth}`).join(' '),
                        fill: 'none',
                        stroke: 'var(--line)',
                        'stroke-width': '1',
                        'stroke-dasharray': '4 4',
                      }),
                    ...scene.yTicks.map((tick, i) =>
                      h.svgText
                        .key(`y-${i}`)
                        .attrs({
                          x: '-8',
                          y: String(tick.y + 4),
                          'text-anchor': 'end',
                          fill: 'var(--fg-muted)',
                          'font-size': '11',
                        })
                        .children(tick.label),
                    ),
                    ...scene.xTicks.map((tick, i) =>
                      h.svgText
                        .key(`x-${i}`)
                        .attrs({
                          x: String(tick.x),
                          y: String(scene.innerHeight + 20),
                          'text-anchor': 'middle',
                          fill: 'var(--fg-muted)',
                          'font-size': '11',
                        })
                        .children(tick.label),
                    ),
                    active &&
                      h.line.key('crosshair').attrs({
                        x1: String(active.cx),
                        y1: '0',
                        x2: String(active.cx),
                        y2: String(scene.innerHeight),
                        stroke: 'var(--line-strong)',
                        'stroke-width': '1',
                        'stroke-dasharray': '3 3',
                      }),
                    ...scene.points.map((pt) => {
                      const opacity = ScatterChartScene.scatterPointOpacity(
                        pt,
                        model.hoveredPoint,
                        model.hoveredSeries,
                      );
                      const isActive = active?.index === pt.index;
                      return h.path
                        .key(`pt-${pt.index}`)
                        .class(stylex.props(web.point).className)
                        .attrs({
                          d: ScatterChartScene.circlePath(pt.cx, pt.cy, isActive ? pt.r + 2 : pt.r),
                          fill: pt.strokeWidth > 0 ? 'var(--bg)' : pt.color,
                          stroke: isActive ? 'var(--fg)' : pt.color,
                          'stroke-width': String(
                            isActive ? Math.max(2, pt.strokeWidth) : pt.strokeWidth,
                          ),
                          opacity: String(opacity),
                          'data-point': String(pt.index),
                          'data-series': pt.seriesKey,
                        })
                        .on(
                          'pointerenter',
                          UiScatterChartOptions.ScatterMessage.HoveredPoint({ index: pt.index }),
                        )
                        .on(
                          'click',
                          UiScatterChartOptions.ScatterMessage.HoveredPoint({
                            index: model.hoveredPoint === pt.index ? -1 : pt.index,
                          }),
                        );
                    }),
                  ),
              ),
            active &&
              h.div
                .class(stylex.props(styles.tooltipBox, web.tooltipBox).className)
                .style({ left: `${tipLeft}px`, top: `${tipTop}px` })
                .children(
                  h.div
                    .class(stylex.props(styles.tooltipPanel).className)
                    .children(
                      h.div
                        .class(stylex.props(styles.tooltipTitle, web.nowrap).className)
                        .children(active.fullDateLabel),
                      h.div
                        .class(stylex.props(styles.tooltipRow).className)
                        .children(
                          h.div
                            .class(stylex.props(styles.tooltipName).className)
                            .children(
                              h.span
                                .class(stylex.props(styles.tooltipDot).className)
                                .style({ backgroundColor: active.color }),
                              h.span
                                .class(stylex.props(styles.tooltipLabel).className)
                                .children(active.seriesLabel),
                            ),
                          h.span
                            .class(stylex.props(styles.tooltipValue, web.tabular).className)
                            .children(active.formattedValue),
                        ),
                    ),
                ),
          ),
        h.props.legend.length > 0 &&
          h.div
            .class(stylex.props(styles.legendList).className)
            .attrs({ role: 'list', 'aria-label': 'Series legend' })
            .children(
              h.props.legend.map((item, idx) =>
                h.div
                  .key(item.label)
                  .class(
                    stylex.props(
                      styles.legendRow,
                      web.legendRow,
                      model.hoveredSeries === idx && styles.legendRowHovered,
                      model.hoveredSeries !== null &&
                        model.hoveredSeries !== idx &&
                        styles.legendRowFaded,
                    ).className,
                  )
                  .attrs({
                    role: 'listitem',
                    tabindex: '0',
                    'aria-label': `${item.label}: ${Format.groupedInteger(item.value)}`,
                  })
                  .on(
                    'pointerenter',
                    UiScatterChartOptions.ScatterMessage.HoveredSeries({ index: idx }),
                  )
                  .on(
                    'pointerleave',
                    UiScatterChartOptions.ScatterMessage.HoveredSeries({ index: null }),
                  )
                  .on('focus', UiScatterChartOptions.ScatterMessage.HoveredSeries({ index: idx }))
                  .on('blur', UiScatterChartOptions.ScatterMessage.HoveredSeries({ index: null }))
                  .children(
                    h.span
                      .class(stylex.props(styles.legendDot).className)
                      .style({ backgroundColor: item.color }),
                    h.span.class(stylex.props(styles.legendLabel).className).children(item.label),
                    h.span
                      .class(stylex.props(styles.legendValue, web.tabular).className)
                      .children(Format.groupedInteger(item.value)),
                  ),
              ),
            ),
      );
  },
});

/**
 * Scatter and jitter strip-plot chart with deterministic jitter, interactive
 * point tooltip inspection, keyboard navigation, and series legend dimming.
 * @public
 */
export function scatterChart<M>(h: Html.H<M>, options: ScatterChartOptions) {
  return Chart(h, { key: options.title, props: UiScatterChartOptions.scatterProps(options) });
}
