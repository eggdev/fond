import * as Native from '@effect/ui-native/Native';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import type { ComposedChartOptions } from '@repo/design-system/ui/composed-chart-options';
import * as ComposedChartScene from '@repo/design-system/ui/composed-chart-scene';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { chartsFinance } from '@repo/design-system/ui/native/styles/charts-finance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const roundCap = 1;

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M${x.toFixed(1)},${y.toFixed(1)} h${w.toFixed(1)} v${h.toFixed(1)} h${(-w).toFixed(1)} Z`;
}

function circlePath(cx: number, cy: number, r: number): string {
  return `M ${(cx - r).toFixed(1)},${cy.toFixed(1)} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
}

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
    return Math.max(8, ComposedChartScene.composedMargin.left + cx - 170);
  }
  return Math.min(Math.max(8, width - 170), ComposedChartScene.composedMargin.left + cx + 10);
}

const InnerComposed = Native.component({
  name: 'DesignSystemComposedChart',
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
      const scene = ComposedChartScene.composedScene(
        {
          title: $.props.title,
          data: $.props.data.map((row) => ({
            ...row,
            date:
              typeof row['date'] === 'number' || typeof row['date'] === 'string' ? row['date'] : 0,
          })),
          bars: $.props.bars,
          lines: $.props.lines,
          stacked: $.props.stacked,
          stackGap: $.props.stackGap,
          legendHoveredIndex: $.props.legendHoveredIndex,
        },
        $.model.width,
        $.model.height,
      );
      return $.evolve({
        hovered: ComposedChartScene.composedIndexAt(
          scene,
          x * scene.width - ComposedChartScene.composedMargin.left,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = chartsFinance(t);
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
      model.width,
      model.height,
    );
    const active = model.hovered >= 0 ? (scene.rows[model.hovered] ?? null) : null;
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
                .prop('minX', -ComposedChartScene.composedMargin.left)
                .prop('minY', -ComposedChartScene.composedMargin.top)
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
                  ...scene.bars.map((bar) =>
                    ChartSvg.chartPath
                      .key(`bar-${bar.seriesKey}-${bar.rowIndex}`)
                      .prop('d', rectPath(bar.x, bar.y, bar.width, bar.height))
                      .prop('fill', bar.color)
                      .prop(
                        'fillOpacity',
                        ComposedChartScene.composedSeriesOpacity(
                          bar.seriesIndex,
                          h.props.legendHoveredIndex,
                        ),
                      ),
                  ),
                  ...scene.lines.flatMap((line) => {
                    const opacity = ComposedChartScene.composedSeriesOpacity(
                      line.seriesIndex,
                      h.props.legendHoveredIndex,
                    );
                    const pt = active ? (line.points[active.index] ?? null) : null;
                    return [
                      ChartSvg.chartPath
                        .key(`line-${line.key}`)
                        .prop('d', line.path)
                        .prop('fill', 'none')
                        .prop('stroke', line.color)
                        .prop('strokeWidth', 2.5)
                        .prop('strokeLinecap', roundCap)
                        .prop('strokeOpacity', opacity),
                      ...(pt
                        ? [
                            ChartSvg.chartPath
                              .key(`dot-${line.key}`)
                              .prop('d', circlePath(pt.x, pt.y, 4.5))
                              .prop('fill', line.color),
                          ]
                        : []),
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
                        top: ComposedChartScene.composedMargin.top + tick.position,
                      })
                      .children(h.text.style(s.tickText.text).children(tick.label)),
                  ),
                  ...scene.xTicks.map((tick) =>
                    h.view
                      .key(`xtick-${tick.label}`)
                      .style({
                        ...s.xTick.view,
                        left: ComposedChartScene.composedMargin.left + tick.position,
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
                        top: ComposedChartScene.composedMargin.top,
                      })
                      .children(
                        h.view.style(s.tooltipPanel.view).children(
                          h.view
                            .style(s.tooltipHeader.view)
                            .children(h.text.style(s.tooltipHeader.text).children(active.fullDate)),
                          h.view.style(s.tooltipBody.view).children(
                            ...active.entries.map((entry) =>
                              h.view
                                .key(entry.key)
                                .style(s.tooltipRow.view)
                                .children(
                                  h.view.style(s.tooltipName.view).children(
                                    h.view.style({
                                      ...s.tooltipDot.view,
                                      backgroundColor: entry.color,
                                    }),
                                    h.text.style(s.tooltipLabel.text).children(entry.label),
                                  ),
                                  h.text
                                    .style(s.tooltipValue.text)
                                    .children(Format.groupedInteger(entry.value)),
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
            text: active ? ComposedChartScene.composedRowSummary(active) : scene.rangeLabel,
          })
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('press', ({ x, y }) => Message.Touched({ x, y }))
          .on('accessibilityAction', ({ actionName }) =>
            Message.Hovered({ index: stepIndex(model.hovered, actionName, scene.rows.length) }),
          )
          .on('pointerMove', ({ offsetX }) =>
            Message.Hovered({
              index: ComposedChartScene.composedIndexAt(
                scene,
                offsetX - ComposedChartScene.composedMargin.left,
              ),
            }),
          )
          .on('pointerLeave', Message.Hovered({ index: -1 })),
      );
  },
});

/** Native Fabric-safe composed bar + line chart supporting grouped and stacked layouts. */
export function composedChart<M>(h: ThemedH<M>, options: ComposedChartOptions) {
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
