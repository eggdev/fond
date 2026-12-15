import * as Native from '@effect/ui-native/Native';
import type { CandlestickChartOptions } from '@repo/design-system/ui/candlestick-chart-options';
import * as CandlestickChartScene from '@repo/design-system/ui/candlestick-chart-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { chartsFinance } from '@repo/design-system/ui/native/styles/charts-finance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M${x.toFixed(1)},${y.toFixed(1)} h${w.toFixed(1)} v${h.toFixed(1)} h${(-w).toFixed(1)} Z`;
}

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
  Resized: { width: Schema.Number, height: Schema.Number },
  Hovered: { index: Schema.Int },
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

function stepIndex(index: number, action: string, count: number): number {
  if (count === 0) {
    return -1;
  }
  if (action === 'decrement') {
    return index <= 0 ? 0 : index - 1;
  }
  return Math.min(count - 1, index + 1);
}

function computeTooltipLeft(cx: number, innerWidth: number, width: number): number {
  if (cx > innerWidth * 0.55) {
    return Math.max(8, CandlestickChartScene.candlestickMargin.left + cx - 170);
  }
  return Math.min(Math.max(8, width - 170), CandlestickChartScene.candlestickMargin.left + cx + 10);
}

const InnerCandlestick = Native.component({
  name: 'DesignSystemCandlestickChart',
  reads: Theme.nativeThemeReads,
  props: Props,
  model: Schema.Struct({ width: Schema.Number, height: Schema.Number, hovered: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ width: 0, height: 0, hovered: -1 }),
  update: {
    Resized: ($, { width, height }) =>
      width > 0 && height > 0 && (width !== $.model.width || height !== $.model.height)
        ? $.evolve({ width, height })
        : $.model,
    Hovered: ($, { index }) => (index === $.model.hovered ? $.model : $.evolve({ hovered: index })),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x }) => {
      const scene = CandlestickChartScene.candlestickScene(
        {
          title: $.props.title,
          data: $.props.data,
          ...($.props.positiveColor ? { positiveColor: $.props.positiveColor } : {}),
          ...($.props.negativeColor ? { negativeColor: $.props.negativeColor } : {}),
          legendHoveredIndex: $.props.legendHoveredIndex,
        },
        $.model.width,
        $.model.height,
      );
      return $.evolve({
        hovered: CandlestickChartScene.candlestickIndexAt(
          scene,
          x * scene.width - CandlestickChartScene.candlestickMargin.left,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = chartsFinance(t);
    const scene = CandlestickChartScene.candlestickScene(
      {
        title: h.props.title,
        data: h.props.data,
        ...(h.props.positiveColor ? { positiveColor: h.props.positiveColor } : {}),
        ...(h.props.negativeColor ? { negativeColor: h.props.negativeColor } : {}),
        ...(h.props.revealSignature ? { revealSignature: h.props.revealSignature } : {}),
        legendHoveredIndex: h.props.legendHoveredIndex,
      },
      model.width,
      model.height,
    );
    const active = model.hovered >= 0 ? (scene.candles[model.hovered] ?? null) : null;
    const tooltipLeft = active ? computeTooltipLeft(active.cx, scene.innerWidth, scene.width) : 0;

    return h.view
      .style({ ...s.plot.view, aspectRatio: 2 })
      .on('layout', ({ layout }) => Message.Resized({ width: layout.width, height: layout.height }))
      .children(
        ...(model.width > 0
          ? [
              ChartSvg.chartSurface
                .key('svg')
                .style(fill)
                .prop('minX', -CandlestickChartScene.candlestickMargin.left)
                .prop('minY', -CandlestickChartScene.candlestickMargin.top)
                .prop('vbWidth', scene.width)
                .prop('vbHeight', scene.height)
                .prop('bbWidth', '100%')
                .prop('bbHeight', '100%')
                .children(
                  ChartSvg.chartPath
                    .key('grid')
                    .prop(
                      'd',
                      scene.yTicks
                        .map(
                          (tick) =>
                            `M0,${tick.position.toFixed(1)} H${scene.innerWidth.toFixed(1)}`,
                        )
                        .join(' '),
                    )
                    .prop('fill', 'none')
                    .prop('stroke', t.line)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [4, 4]),
                  ...(active
                    ? [
                        ChartSvg.chartPath
                          .key('crosshair')
                          .prop('d', `M${active.cx.toFixed(1)},0 V${scene.innerHeight.toFixed(1)}`)
                          .prop('fill', 'none')
                          .prop('stroke', t.fgMuted)
                          .prop('strokeWidth', 1)
                          .prop('strokeDasharray', [3, 3]),
                      ]
                    : []),
                  ...scene.candles.flatMap((candle) => {
                    const opacity = CandlestickChartScene.candlestickOpacity(
                      candle,
                      model.hovered,
                      h.props.legendHoveredIndex,
                    );
                    return [
                      ChartSvg.chartPath
                        .key(`wick-${candle.index}`)
                        .prop(
                          'd',
                          `M${candle.cx.toFixed(1)},${candle.wickTop.toFixed(1)} V${candle.wickBottom.toFixed(1)}`,
                        )
                        .prop('fill', 'none')
                        .prop('stroke', candle.color)
                        .prop('strokeWidth', 1.5)
                        .prop('strokeOpacity', opacity),
                      ChartSvg.chartPath
                        .key(`body-${candle.index}`)
                        .prop(
                          'd',
                          rectPath(
                            candle.bodyX,
                            candle.bodyTop,
                            candle.bodyWidth,
                            candle.bodyHeight,
                          ),
                        )
                        .prop('fill', candle.color)
                        .prop('fillOpacity', opacity),
                    ];
                  }),
                ),
              h.view
                .key('axes')
                .style(s.layer.view)
                .children(
                  ...scene.yTicks.map((tick) =>
                    h.view
                      .key(`ytick-${tick.label}`)
                      .style({
                        ...s.yTick.view,
                        top: CandlestickChartScene.candlestickMargin.top + tick.position,
                      })
                      .children(h.text.style(s.tickText.text).children(tick.label)),
                  ),
                  ...scene.xTicks.map((tick) =>
                    h.view
                      .key(`xtick-${tick.label}`)
                      .style({
                        ...s.xTick.view,
                        left: CandlestickChartScene.candlestickMargin.left + tick.position,
                      })
                      .children(h.text.style(s.tickText.text).children(tick.label)),
                  ),
                ),
              ...(active
                ? [
                    h.view
                      .key('tooltip')
                      .style({
                        ...s.tooltipAnchor.view,
                        left: tooltipLeft,
                        top: CandlestickChartScene.candlestickMargin.top,
                      })
                      .children(
                        h.view.style(s.tooltipPanel.view).children(
                          h.view
                            .style(s.tooltipHeader.view)
                            .children(h.text.style(s.tooltipHeader.text).children(active.fullDate)),
                          h.view.style(s.tooltipBody.view).children(
                            ...(
                              [
                                ['Open', CandlestickChartScene.formatPrice(active.open)],
                                ['High', CandlestickChartScene.formatPrice(active.high)],
                                ['Low', CandlestickChartScene.formatPrice(active.low)],
                                ['Close', CandlestickChartScene.formatPrice(active.close)],
                                ['Change', CandlestickChartScene.formatSignedPct(active.changePct)],
                              ] as const
                            ).map(([label, value]) =>
                              h.view
                                .key(label)
                                .style(s.tooltipRow.view)
                                .children(
                                  h.text.style(s.tooltipLabel.text).children(label),
                                  h.text.style(s.tooltipValue.text).children(value),
                                ),
                            ),
                          ),
                        ),
                      ),
                  ]
                : []),
            ]
          : []),
        h.view
          .key('touch')
          .ref(ChartTouch.chartTouchSurface)
          .style(fill)
          .prop('accessible', true)
          .prop('accessibilityRole', 'adjustable')
          .prop('accessibilityLabel', h.props.title)
          .prop('accessibilityValue', {
            text: active ? CandlestickChartScene.candlestickSummary(active) : scene.rangeLabel,
          })
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('press', ({ x, y }) => Message.Touched({ x, y }))
          .on('accessibilityAction', ({ actionName }) =>
            Message.Hovered({ index: stepIndex(model.hovered, actionName, scene.candles.length) }),
          )
          .on('pointerMove', ({ offsetX }) =>
            Message.Hovered({
              index: CandlestickChartScene.candlestickIndexAt(
                scene,
                offsetX - CandlestickChartScene.candlestickMargin.left,
              ),
            }),
          )
          .on('pointerLeave', Message.Hovered({ index: -1 })),
      );
  },
});

/** Native Fabric-safe OHLC candlestick chart with touch inspection and VoiceOver stepping. */
export function candlestickChart<M>(h: ThemedH<M>, options: CandlestickChartOptions) {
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
