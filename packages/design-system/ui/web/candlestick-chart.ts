import type { CandlestickChartOptions } from '@repo/design-system/ui/candlestick-chart-options';
import * as CandlestickChartScene from '@repo/design-system/ui/candlestick-chart-scene';
import { chartsFinance as styles } from '@repo/design-system/ui/styles/charts-finance';
import { chartsFinanceWeb as webStyles } from '@repo/design-system/ui/web/internal/charts-finance.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const Props = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(
    Schema.Struct({
      date: Schema.Union([Schema.Number, Schema.String]),
      open: Schema.Number,
      high: Schema.Number,
      low: Schema.Number,
      close: Schema.Number,
    }),
  ),
  positiveColor: Schema.UndefinedOr(Schema.String),
  negativeColor: Schema.UndefinedOr(Schema.String),
  revealSignature: Schema.UndefinedOr(Schema.String),
  legendHoveredIndex: Schema.NullOr(Schema.Number),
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

function computeTooltipLeft(cx: number, innerWidth: number, width: number): number {
  if (cx > innerWidth * 0.55) {
    return Math.max(8, CandlestickChartScene.candlestickMargin.left + cx - 180);
  }
  return Math.min(width - 176, CandlestickChartScene.candlestickMargin.left + cx + 14);
}

const InnerCandlestick = Html.component({
  name: 'DesignSystemCandlestickChart',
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
    const scene = CandlestickChartScene.candlestickScene(
      {
        title: h.props.title,
        data: h.props.data,
        ...(h.props.positiveColor ? { positiveColor: h.props.positiveColor } : {}),
        ...(h.props.negativeColor ? { negativeColor: h.props.negativeColor } : {}),
        ...(h.props.revealSignature ? { revealSignature: h.props.revealSignature } : {}),
        legendHoveredIndex: h.props.legendHoveredIndex,
      },
      0,
      0,
    );
    const active = model.hovered >= 0 ? (scene.candles[model.hovered] ?? null) : null;
    const tooltipLeft = active ? computeTooltipLeft(active.cx, scene.innerWidth, scene.width) : 0;

    return h.div
      .class(stylex.props(styles.plot, webStyles.plotFrame).className)
      .attrs({
        role: 'img',
        tabindex: '0',
        'aria-label': active
          ? `${h.props.title}. ${CandlestickChartScene.candlestickSummary(active)}`
          : h.props.title,
        'data-reveal': h.props.revealSignature ?? '0',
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
        h.svg
          .class(stylex.props(webStyles.svg).className)
          .attrs({
            'aria-hidden': 'true',
            viewBox: `0 0 ${scene.width} ${scene.height}`,
          })
          .children(
            h.g
              .class(stylex.props(webStyles.hit).className)
              .attr(
                'transform',
                `translate(${CandlestickChartScene.candlestickMargin.left},${CandlestickChartScene.candlestickMargin.top})`,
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
                ...(active
                  ? [
                      h.line.key('crosshair').attrs({
                        x1: String(active.cx),
                        y1: '0',
                        x2: String(active.cx),
                        y2: String(scene.innerHeight),
                        stroke: 'var(--fg-muted)',
                        'stroke-width': '1',
                        'stroke-dasharray': '3,3',
                        opacity: '0.6',
                      }),
                    ]
                  : []),
                ...scene.candles.map((candle) => {
                  const opacity = CandlestickChartScene.candlestickOpacity(
                    candle,
                    model.hovered,
                    h.props.legendHoveredIndex,
                  );
                  return h.g
                    .key(`candle-${candle.index}`)
                    .class(stylex.props(webStyles.seriesDim, webStyles.reveal).className)
                    .attrs({
                      opacity: String(opacity),
                      'data-candle': String(candle.index),
                      'data-direction': candle.isUp ? 'up' : 'down',
                    })
                    .children(
                      h.line.attrs({
                        x1: String(candle.cx),
                        y1: String(candle.wickTop),
                        x2: String(candle.cx),
                        y2: String(candle.wickBottom),
                        stroke: candle.color,
                        'stroke-width': '1.5',
                      }),
                      h.rect.attrs({
                        x: String(candle.bodyX),
                        y: String(candle.bodyTop),
                        width: String(candle.bodyWidth),
                        height: String(candle.bodyHeight),
                        rx: '2',
                        fill: candle.color,
                      }),
                    );
                }),
                ...scene.candles.map((candle) =>
                  h.rect
                    .key(`hit-${candle.index}`)
                    .attrs({
                      x: String(candle.hitX),
                      y: '0',
                      width: String(candle.hitWidth),
                      height: String(scene.innerHeight),
                      fill: 'transparent',
                      'data-row': String(candle.index),
                    })
                    .on('pointerenter', Message.Hovered({ index: candle.index }))
                    .on('pointerdown', Message.Hovered({ index: candle.index })),
                ),
              ),
          ),
        h.div.class(stylex.props(styles.layer).className).children(
          ...scene.yTicks.map((tick) =>
            h.div
              .key(`ytick-${tick.label}`)
              .class(stylex.props(styles.yTick).className)
              .style({ top: `${CandlestickChartScene.candlestickMargin.top + tick.position}px` })
              .children(h.span.class(stylex.props(styles.tickText).className).children(tick.label)),
          ),
          ...scene.xTicks.map((tick) =>
            h.div
              .key(`xtick-${tick.label}`)
              .class(stylex.props(styles.xTick).className)
              .style({ left: `${CandlestickChartScene.candlestickMargin.left + tick.position}px` })
              .children(h.span.class(stylex.props(styles.tickText).className).children(tick.label)),
          ),
        ),
        active &&
          h.div
            .key('tooltip')
            .class(stylex.props(styles.tooltipAnchor).className)
            .style({
              left: `${tooltipLeft}px`,
              top: `${CandlestickChartScene.candlestickMargin.top}px`,
            })
            .children(
              h.div.class(stylex.props(styles.tooltipPanel).className).children(
                h.div.class(stylex.props(styles.tooltipHeader).className).children(active.fullDate),
                h.div.class(stylex.props(styles.tooltipBody).className).children(
                  ...(
                    [
                      ['Open', CandlestickChartScene.formatPrice(active.open)],
                      ['High', CandlestickChartScene.formatPrice(active.high)],
                      ['Low', CandlestickChartScene.formatPrice(active.low)],
                      ['Close', CandlestickChartScene.formatPrice(active.close)],
                      ['Change', CandlestickChartScene.formatSignedPct(active.changePct)],
                    ] as const
                  ).map(([label, value]) =>
                    h.div
                      .key(label)
                      .class(stylex.props(styles.tooltipRow).className)
                      .children(
                        h.span.class(stylex.props(styles.tooltipLabel).className).children(label),
                        h.span.class(stylex.props(styles.tooltipValue).className).children(value),
                      ),
                  ),
                ),
              ),
            ),
      );
  },
});

/** OHLC financial candlestick chart with wicks, bodies, keyboard stepping, and hover tooltip. */
export function candlestickChart<M>(h: Html.H<M>, options: CandlestickChartOptions) {
  return InnerCandlestick(h, {
    key: `candlestick-${options.title}-${options.revealSignature ?? '0'}`,
    props: {
      title: options.title,
      data: options.data.map((pt) => ({
        date: pt.date instanceof Date ? pt.date.getTime() : pt.date,
        open: pt.open,
        high: pt.high,
        low: pt.low,
        close: pt.close,
      })),
      positiveColor: options.positiveColor,
      negativeColor: options.negativeColor,
      revealSignature: options.revealSignature,
      legendHoveredIndex: options.legendHoveredIndex ?? null,
    },
  });
}
