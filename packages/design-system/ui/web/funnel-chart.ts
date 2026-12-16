import type { FunnelChartOptions } from '@repo/design-system/ui/funnel-chart-options';
import * as UiFunnelChartOptions from '@repo/design-system/ui/funnel-chart-options';
import * as FunnelChartScene from '@repo/design-system/ui/funnel-chart-scene';
import { chartsMatrix as styles } from '@repo/design-system/ui/styles/charts-matrix';
import { chartsMatrixWeb as web } from '@repo/design-system/ui/web/internal/charts-matrix.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

type Msg = typeof UiFunnelChartOptions.FunnelMessage.Type;

const trackPlot = Mount.makeStream(
  'DesignSystemFunnelPlot',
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
            UiFunnelChartOptions.FunnelMessage.Resized({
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

function nextStage(current: number, key: string, count: number, isVertical: boolean): number {
  if (count <= 0) {
    return -1;
  }
  const prevKey = isVertical ? 'ArrowUp' : 'ArrowLeft';
  const nextKey = isVertical ? 'ArrowDown' : 'ArrowRight';
  if (key === 'Escape') {
    return -1;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return count - 1;
  }
  if (key === nextKey) {
    return current < 0 ? 0 : Math.min(count - 1, current + 1);
  }
  if (key === prevKey) {
    return current < 0 ? count - 1 : Math.max(0, current - 1);
  }
  return current;
}

const Chart = Html.component(UiFunnelChartOptions.funnelSpec).make({
  init: UiFunnelChartOptions.funnelBehavior.init,
  update: {
    Resized: ($, { width, height }) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredStage: ($, { index }) => $.evolve({ hoveredStage: index }),
  },
  view: (h, model) => {
    const scene = FunnelChartScene.funnelScene(h.props, model.width);
    const active = model.hoveredStage >= 0 ? (scene.stages[model.hoveredStage] ?? null) : null;
    const id = h.id('funnel');
    const isVertical = scene.orientation === 'vertical';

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
              ? `${h.props.title}. ${FunnelChartScene.funnelSummary(active)}`
              : h.props.title,
          })
          .onMount(trackPlot({ title: h.props.title }))
          .on('pointerleave', UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: -1 }))
          .on('blur', UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: -1 }))
          .on('keydown', (e) => {
            const next = nextStage(model.hoveredStage, e.key, scene.stages.length, isVertical);
            return next === model.hoveredStage
              ? undefined
              : UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: next });
          })
          .children(
            h.svg
              .class(stylex.props(web.svg).className)
              .attrs({
                viewBox: `0 0 ${scene.width} ${scene.height}`,
                'aria-hidden': 'true',
              })
              .children(
                h.defs.children(
                  ...scene.stages
                    .filter((s) => s.gradient.length > 0)
                    .map((s) =>
                      h.linearGradient
                        .key(`grad-${s.index}`)
                        .attrs({
                          id: `${id}-grad-${s.index}`,
                          x1: '0%',
                          y1: '0%',
                          x2: '100%',
                          y2: '0%',
                        })
                        .children(
                          s.gradient.map((stop, si) =>
                            h.stop.key(`s-${si}`).attrs({
                              offset: `${Math.round(stop.offset * 100)}%`,
                              'stop-color': stop.color,
                            }),
                          ),
                        ),
                    ),
                ),
                scene.gridPath.length > 0 &&
                  h.path.key('grid').attrs({
                    d: scene.gridPath,
                    fill: 'none',
                    stroke: 'var(--line)',
                    'stroke-width': '1',
                    'stroke-dasharray': '4 4',
                  }),
                ...scene.stages.flatMap((stage) => {
                  const isActive = active?.index === stage.index;
                  const dimmed = active !== null && !isActive;
                  const fillRef =
                    stage.gradient.length > 0 ? `url(#${id}-grad-${stage.index})` : stage.color;
                  const textX = scene.labelAlign === 'start' ? stage.x + 10 : stage.x + stage.w / 2;
                  const textAnchor = scene.labelAlign === 'start' ? 'start' : 'middle';
                  const centerY = stage.y + stage.h / 2;
                  return [
                    h.path
                      .key(`stage-${stage.index}`)
                      .class(stylex.props(web.stage).className)
                      .attrs({
                        d: stage.path,
                        fill: fillRef,
                        opacity: dimmed ? '0.45' : '0.95',
                        stroke: isActive ? 'var(--fg)' : 'none',
                        'stroke-width': isActive ? '1.5' : '0',
                        'data-stage': String(stage.index),
                      })
                      .on(
                        'pointerenter',
                        UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: stage.index }),
                      )
                      .on(
                        'click',
                        UiFunnelChartOptions.FunnelMessage.HoveredStage({
                          index: model.hoveredStage === stage.index ? -1 : stage.index,
                        }),
                      ),
                    ...(stage.stripePath
                      ? [
                          h.path.key(`stripe-${stage.index}`).attrs({
                            d: stage.stripePath,
                            fill: 'none',
                            stroke: 'var(--bg)',
                            'stroke-opacity': '0.24',
                            'stroke-width': '1',
                            'pointer-events': 'none',
                          }),
                        ]
                      : []),
                    h.svgText
                      .key(`val-${stage.index}`)
                      .attrs({
                        x: String(textX),
                        y: String(centerY - 2),
                        'text-anchor': textAnchor,
                        fill: 'var(--on-accent)',
                        'font-size': '12',
                        'font-weight': '600',
                        'pointer-events': 'none',
                      })
                      .children(stage.displayValue),
                    h.svgText
                      .key(`lbl-${stage.index}`)
                      .attrs({
                        x: String(textX),
                        y: String(centerY + 13),
                        'text-anchor': textAnchor,
                        fill: 'var(--on-accent)',
                        'fill-opacity': '0.88',
                        'font-size': '10',
                        'pointer-events': 'none',
                      })
                      .children(
                        scene.showPercentage
                          ? `${stage.label} · ${stage.pctOfFirst}%`
                          : stage.label,
                      ),
                  ];
                }),
              ),
          ),
        h.div
          .class(stylex.props(styles.funnelSummaryRow).className)
          .attrs({ role: 'list', 'aria-label': `${h.props.title} conversion stages` })
          .children(
            scene.stages.map((stage) => {
              const isActive = active?.index === stage.index;
              return h.div
                .key(`card-${stage.index}`)
                .class(
                  stylex.props(
                    styles.funnelStageCard,
                    web.legendRow,
                    isActive && styles.funnelStageCardActive,
                  ).className,
                )
                .attrs({
                  role: 'listitem',
                  tabindex: '0',
                  'aria-label': FunnelChartScene.funnelSummary(stage),
                })
                .on(
                  'pointerenter',
                  UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: stage.index }),
                )
                .on('pointerleave', UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: -1 }))
                .on(
                  'focus',
                  UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: stage.index }),
                )
                .on('blur', UiFunnelChartOptions.FunnelMessage.HoveredStage({ index: -1 }))
                .children(
                  h.span
                    .class(stylex.props(styles.funnelStageLabel).className)
                    .children(stage.label),
                  h.span
                    .class(stylex.props(styles.funnelStageValue, web.tabular).className)
                    .children(stage.displayValue),
                  scene.showPercentage &&
                    h.span
                      .class(stylex.props(styles.funnelStageMeta, web.tabular).className)
                      .children(`${stage.pctOfFirst}% conv`),
                  stage.index > 0 &&
                    h.span
                      .class(stylex.props(styles.funnelDropOff, web.tabular).className)
                      .children(`-${stage.dropOffPct}% drop`),
                );
            }),
          ),
      );
  },
});

/**
 * Conversion funnel chart supporting horizontal and vertical layouts, curved or
 * straight trapezoid edges, gradients, diagonal stripes, and drop-off stage inspection.
 * @public
 */
export function funnelChart<M>(h: Html.H<M>, options: FunnelChartOptions) {
  return Chart(h, { key: options.title, props: UiFunnelChartOptions.funnelProps(options) });
}
