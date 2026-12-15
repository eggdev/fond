import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import type { ComposedChartOptions } from '@repo/design-system/ui/composed-chart-options';
import * as ComposedChartScene from '@repo/design-system/ui/composed-chart-scene';
import { chartsFinance as styles } from '@repo/design-system/ui/styles/charts-finance';
import { chartsFinanceWeb as webStyles } from '@repo/design-system/ui/web/internal/charts-finance.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const SeriesSpec = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  color: Schema.String,
});

const Props = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
  bars: Schema.Array(SeriesSpec),
  lines: Schema.Array(SeriesSpec),
  stacked: Schema.Boolean,
  stackGap: Schema.Number,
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
    return Math.max(8, ComposedChartScene.composedMargin.left + cx - 180);
  }
  return Math.min(width - 176, ComposedChartScene.composedMargin.left + cx + 14);
}

const InnerComposed = Html.component({
  name: 'DesignSystemComposedChart',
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
    const scene = ComposedChartScene.composedScene(
      {
        title: h.props.title,
        data: h.props.data.map((row) => ({
          ...row,
          date:
            typeof row['date'] === 'number' || typeof row['date'] === 'string' ? row['date'] : 0,
        })),
        bars: h.props.bars,
        lines: h.props.lines,
        stacked: h.props.stacked,
        stackGap: h.props.stackGap,
        ...(h.props.revealSignature ? { revealSignature: h.props.revealSignature } : {}),
        legendHoveredIndex: h.props.legendHoveredIndex,
      },
      0,
      0,
    );
    const active = model.hovered >= 0 ? (scene.rows[model.hovered] ?? null) : null;
    const tooltipLeft = active ? computeTooltipLeft(active.cx, scene.innerWidth, scene.width) : 0;

    return h.div
      .class(stylex.props(styles.plot, webStyles.plotFrame).className)
      .attrs({
        role: 'img',
        tabindex: '0',
        'aria-label': active
          ? `${h.props.title}. ${ComposedChartScene.composedRowSummary(active)}`
          : h.props.title,
        'data-mode': h.props.stacked ? 'stacked' : 'grouped',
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
                `translate(${ComposedChartScene.composedMargin.left},${ComposedChartScene.composedMargin.top})`,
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
                ...h.props.bars.map((barSeries, barIdx) => {
                  const opacity = ComposedChartScene.composedSeriesOpacity(
                    barIdx,
                    h.props.legendHoveredIndex,
                  );
                  const rects = scene.bars.filter((b) => b.seriesIndex === barIdx);
                  return h.g
                    .key(`bar-series-${barSeries.key}`)
                    .class(stylex.props(webStyles.seriesDim, webStyles.reveal).className)
                    .attrs({ opacity: String(opacity), 'data-series': barSeries.key })
                    .children(
                      ...rects.map((rect) =>
                        h.rect.key(`bar-${rect.seriesKey}-${rect.rowIndex}`).attrs({
                          x: String(rect.x),
                          y: String(rect.y),
                          width: String(rect.width),
                          height: String(rect.height),
                          rx: '3',
                          fill: rect.color,
                        }),
                      ),
                    );
                }),
                ...scene.lines.map((line) => {
                  const opacity = ComposedChartScene.composedSeriesOpacity(
                    line.seriesIndex,
                    h.props.legendHoveredIndex,
                  );
                  const activePoint = active ? (line.points[active.index] ?? null) : null;
                  return h.g
                    .key(`line-series-${line.key}`)
                    .class(stylex.props(webStyles.seriesDim, webStyles.reveal).className)
                    .attrs({ opacity: String(opacity), 'data-series': line.key })
                    .children(
                      h.path.attrs({
                        d: line.path,
                        fill: 'none',
                        stroke: line.color,
                        'stroke-width': '2.5',
                        'stroke-linecap': 'round',
                        'stroke-linejoin': 'round',
                      }),
                      ...(activePoint
                        ? [
                            h.circle.key(`dot-${line.key}`).attrs({
                              cx: String(activePoint.x),
                              cy: String(activePoint.y),
                              r: '5',
                              fill: line.color,
                              stroke: 'var(--surface)',
                              'stroke-width': '2',
                            }),
                          ]
                        : []),
                    );
                }),
                ...scene.rows.map((row) =>
                  h.rect
                    .key(`hit-${row.index}`)
                    .attrs({
                      x: String(row.hitX),
                      y: '0',
                      width: String(row.hitWidth),
                      height: String(scene.innerHeight),
                      fill: 'transparent',
                      'data-row': String(row.index),
                    })
                    .on('pointerenter', Message.Hovered({ index: row.index }))
                    .on('pointerdown', Message.Hovered({ index: row.index })),
                ),
              ),
          ),
        h.div.class(stylex.props(styles.layer).className).children(
          ...scene.yTicks.map((tick) =>
            h.div
              .key(`ytick-${tick.label}`)
              .class(stylex.props(styles.yTick).className)
              .style({ top: `${ComposedChartScene.composedMargin.top + tick.position}px` })
              .children(h.span.class(stylex.props(styles.tickText).className).children(tick.label)),
          ),
          ...scene.xTicks.map((tick) =>
            h.div
              .key(`xtick-${tick.label}`)
              .class(stylex.props(styles.xTick).className)
              .style({ left: `${ComposedChartScene.composedMargin.left + tick.position}px` })
              .children(h.span.class(stylex.props(styles.tickText).className).children(tick.label)),
          ),
        ),
        active &&
          h.div
            .key('tooltip')
            .class(stylex.props(styles.tooltipAnchor).className)
            .style({ left: `${tooltipLeft}px`, top: `${ComposedChartScene.composedMargin.top}px` })
            .children(
              h.div.class(stylex.props(styles.tooltipPanel).className).children(
                h.div.class(stylex.props(styles.tooltipHeader).className).children(active.fullDate),
                h.div.class(stylex.props(styles.tooltipBody).className).children(
                  ...active.entries.map((entry) =>
                    h.div
                      .key(entry.key)
                      .class(stylex.props(styles.tooltipRow).className)
                      .children(
                        h.div
                          .class(stylex.props(styles.tooltipName).className)
                          .children(
                            h.span
                              .class(stylex.props(styles.tooltipDot).className)
                              .style({ backgroundColor: entry.color }),
                            h.span
                              .class(stylex.props(styles.tooltipLabel).className)
                              .children(entry.label),
                          ),
                        h.span
                          .class(stylex.props(styles.tooltipValue).className)
                          .children(Format.groupedInteger(entry.value)),
                      ),
                  ),
                ),
              ),
            ),
      );
  },
});

/** Composed bar + line dual-series chart supporting grouped and stacked layouts. */
export function composedChart<M>(h: Html.H<M>, options: ComposedChartOptions) {
  return InnerComposed(h, {
    key: `composed-${options.title}-${options.revealSignature ?? '0'}`,
    props: {
      title: options.title,
      data: options.data.map((row) => ({
        ...row,
        date: row.date instanceof Date ? row.date.getTime() : row.date,
      })),
      bars: options.bars,
      lines: options.lines,
      stacked: options.stacked === true,
      stackGap: options.stackGap ?? 2,
      revealSignature: options.revealSignature,
      legendHoveredIndex: options.legendHoveredIndex ?? null,
    },
  });
}
