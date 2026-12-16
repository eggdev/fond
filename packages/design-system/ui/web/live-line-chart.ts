import type { LiveLineChartOptions } from '@repo/design-system/ui/live-line-chart-options';
import * as LiveLineChartState from '@repo/design-system/ui/live-line-chart-state';
import { chartsFinance as styles } from '@repo/design-system/ui/styles/charts-finance';
import { chartsFinanceWeb as webStyles } from '@repo/design-system/ui/web/internal/charts-finance.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const Props = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(Schema.Struct({ time: Schema.Number, value: Schema.Number })),
  value: Schema.Number,
  windowSeconds: Schema.Number,
  paused: Schema.Boolean,
  color: Schema.UndefinedOr(Schema.String),
  showPulse: Schema.Boolean,
});

const Message = UiSchema.TaggedEnum({
  Hovered: { index: Schema.Int },
  Stepped: { delta: Schema.Int },
});

function nextHoveredIndex(current: number, delta: number, count: number): number {
  if (current < 0) {
    return delta > 0 ? 0 : count - 1;
  }
  return Math.max(0, Math.min(count - 1, current + delta));
}

const InnerLiveLine = Html.component({
  name: 'DesignSystemLiveLineChart',
  props: Props,
  model: Schema.Struct({ hovered: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ hovered: -1 }),
  update: {
    Hovered: ($, { index }) => (index === $.model.hovered ? $.model : $.evolve({ hovered: index })),
    Stepped: ($, { delta }) => {
      const count = $.props.data.length;
      if (count === 0) {
        return $.model;
      }
      const next = nextHoveredIndex($.model.hovered, delta, count);
      return $.evolve({ hovered: next });
    },
  },
  view: (h, model) => {
    const scene = LiveLineChartState.liveLineScene(
      {
        title: h.props.title,
        data: h.props.data,
        value: h.props.value,
        windowSeconds: h.props.windowSeconds,
        paused: h.props.paused,
        ...(h.props.color ? { color: h.props.color } : {}),
        showPulse: h.props.showPulse,
      },
      0,
      0,
    );
    const active = model.hovered >= 0 ? (scene.points[model.hovered] ?? null) : null;
    const gradId = `${h.id('live-line')}-area`;
    const slotWidth = scene.points.length > 0 ? scene.innerWidth / scene.points.length : 0;

    return h.div
      .class(stylex.props(styles.plot).className)
      .attrs({
        role: 'img',
        tabindex: '0',
        'aria-label': active
          ? `${h.props.title}. ${LiveLineChartState.liveLineSummary(active)}`
          : `${h.props.title}: ${scene.latestLabel} (${scene.statusLabel})`,
        'data-paused': h.props.paused ? 'true' : 'false',
        'data-window': String(h.props.windowSeconds),
      })
      .on('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          return Message.Stepped({ delta: 1 });
        }
        if (event.key === 'ArrowLeft') {
          return Message.Stepped({ delta: -1 });
        }
        return event.key === 'Escape' ? Message.Hovered({ index: -1 }) : undefined;
      })
      .children(
        h.div
          .class(stylex.props(styles.liveHeader).className)
          .children(
            h.div
              .class(stylex.props(styles.liveStatus).className)
              .children(
                h.div
                  .class(
                    stylex.props(styles.liveBadge, h.props.paused && styles.liveBadgePaused)
                      .className,
                  )
                  .children(
                    h.span.class(
                      stylex.props(styles.liveDot, h.props.paused && styles.liveDotPaused)
                        .className,
                    ),
                    h.span
                      .class(stylex.props(styles.liveStatusText).className)
                      .children(scene.statusLabel),
                  ),
                h.span
                  .class(stylex.props(styles.tickText).className)
                  .children(`${h.props.windowSeconds}s window`),
              ),
            h.span
              .class(stylex.props(styles.liveValue).className)
              .children(active ? active.valueLabel : scene.latestLabel),
          ),
        h.div
          .class(stylex.props(webStyles.plotFrame).className)
          .style({ position: 'relative' })
          .children(
            h.svg
              .class(stylex.props(webStyles.svg).className)
              .attrs({
                'aria-hidden': 'true',
                viewBox: `0 0 ${scene.width} ${scene.height}`,
              })
              .children(
                h.defs.children(
                  h.linearGradient
                    .attrs({ id: gradId, x1: '0%', x2: '0%', y1: '0%', y2: '100%' })
                    .children(
                      h.stop
                        .attrs({ offset: '0%' })
                        .style({ stopColor: scene.color, stopOpacity: '0.28' }),
                      h.stop
                        .attrs({ offset: '100%' })
                        .style({ stopColor: scene.color, stopOpacity: '0' }),
                    ),
                ),
                h.g
                  .class(stylex.props(webStyles.hit).className)
                  .attr(
                    'transform',
                    `translate(${LiveLineChartState.liveLineMargin.left},${LiveLineChartState.liveLineMargin.top})`,
                  )
                  .on('pointerleave', Message.Hovered({ index: -1 }))
                  .children(
                    ...scene.yTicks.map((tick) =>
                      h.line.key(`grid-${tick.label}`).attrs({
                        x1: '0',
                        y1: String(tick.position),
                        x2: String(scene.innerWidth),
                        y2: String(tick.position),
                        stroke: 'var(--line)',
                        'stroke-width': '1',
                        'stroke-dasharray': '4,4',
                      }),
                    ),
                    scene.areaPath &&
                      h.path.key('area').attrs({ d: scene.areaPath, fill: `url(#${gradId})` }),
                    scene.linePath &&
                      h.path.key('line').attrs({
                        d: scene.linePath,
                        fill: 'none',
                        stroke: scene.color,
                        'stroke-width': '2',
                        'stroke-linecap': 'round',
                        'stroke-linejoin': 'round',
                      }),
                    ...(scene.head
                      ? [
                          ...(h.props.showPulse && !h.props.paused
                            ? [
                                h.circle
                                  .key('pulse')
                                  .class(stylex.props(webStyles.livePulse).className)
                                  .attrs({
                                    cx: String(scene.head.x),
                                    cy: String(scene.head.y),
                                    r: '6',
                                    fill: scene.color,
                                  }),
                              ]
                            : []),
                          h.circle.key('head').attrs({
                            cx: String(scene.head.x),
                            cy: String(scene.head.y),
                            r: '4',
                            fill: scene.color,
                            stroke: 'var(--surface)',
                            'stroke-width': '2',
                          }),
                        ]
                      : []),
                    ...(active
                      ? [
                          h.line.key('crosshair').attrs({
                            x1: String(active.x),
                            y1: '0',
                            x2: String(active.x),
                            y2: String(scene.innerHeight),
                            stroke: 'var(--fg-muted)',
                            'stroke-width': '1',
                            'stroke-dasharray': '3,3',
                            opacity: '0.6',
                          }),
                          h.circle.key('active-dot').attrs({
                            cx: String(active.x),
                            cy: String(active.y),
                            r: '5',
                            fill: scene.color,
                            stroke: 'var(--surface)',
                            'stroke-width': '2',
                          }),
                        ]
                      : []),
                    ...scene.points.map((pt) =>
                      h.rect
                        .key(`hit-${pt.index}`)
                        .attrs({
                          x: String(Math.max(0, pt.x - slotWidth / 2)),
                          y: '0',
                          width: String(Math.max(4, slotWidth)),
                          height: String(scene.innerHeight),
                          fill: 'transparent',
                          'data-row': String(pt.index),
                        })
                        .on('pointerenter', Message.Hovered({ index: pt.index }))
                        .on('pointerdown', Message.Hovered({ index: pt.index })),
                    ),
                  ),
              ),
            h.div.class(stylex.props(styles.layer).className).children(
              ...scene.yTicks.map((tick) =>
                h.div
                  .key(`ytick-${tick.label}`)
                  .class(stylex.props(styles.yTick).className)
                  .style({ top: `${LiveLineChartState.liveLineMargin.top + tick.position}px` })
                  .children(
                    h.span.class(stylex.props(styles.tickText).className).children(tick.label),
                  ),
              ),
              ...scene.xTicks.map((tick, idx) =>
                h.div
                  .key(`xtick-${idx}`)
                  .class(stylex.props(styles.xTick).className)
                  .style({ left: `${LiveLineChartState.liveLineMargin.left + tick.position}px` })
                  .children(
                    h.span.class(stylex.props(styles.tickText).className).children(tick.label),
                  ),
              ),
            ),
            active &&
              h.div
                .key('tooltip')
                .class(stylex.props(styles.tooltipAnchor).className)
                .style({
                  left: `${Math.min(scene.width - 140, LiveLineChartState.liveLineMargin.left + active.x + 12)}px`,
                  top: `${LiveLineChartState.liveLineMargin.top}px`,
                })
                .children(
                  h.div
                    .class(stylex.props(styles.tooltipPanel).className)
                    .children(
                      h.div
                        .class(stylex.props(styles.tooltipBody).className)
                        .children(
                          h.div
                            .class(stylex.props(styles.tooltipRow).className)
                            .children(
                              h.span
                                .class(stylex.props(styles.tooltipLabel).className)
                                .children(active.timeLabel),
                              h.span
                                .class(stylex.props(styles.tooltipValue).className)
                                .children(active.valueLabel),
                            ),
                        ),
                    ),
                ),
          ),
      );
  },
});

/** Live-streaming time-series line chart with pause state, rolling window, and reduced-motion-safe pulse. */
export function liveLineChart<M>(h: Html.H<M>, options: LiveLineChartOptions) {
  return InnerLiveLine(h, {
    key: `live-line-${options.title}`,
    props: {
      title: options.title,
      data: options.data,
      value: options.value,
      windowSeconds: options.windowSeconds ?? 30,
      paused: options.paused === true,
      color: options.color,
      showPulse: options.showPulse ?? true,
    },
  });
}
