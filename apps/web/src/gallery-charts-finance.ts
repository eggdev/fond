import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as CandlestickChartOptions from '@repo/design-system/ui/candlestick-chart-options';
import * as ComposedChartOptions from '@repo/design-system/ui/composed-chart-options';
import * as LiveLineChartOptions from '@repo/design-system/ui/live-line-chart-options';
import * as SparklineChartOptions from '@repo/design-system/ui/sparkline-chart-options';
import { statFlowDemoDatasets } from '@repo/design-system/ui/stat-flow-chart-options';
import { chartsFinance as financeStyles } from '@repo/design-system/ui/styles/charts-finance';
import { color, font, space } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { candlestickChart } from '@repo/design-system/ui/web/candlestick-chart';
import { composedChart } from '@repo/design-system/ui/web/composed-chart';
import { liveLineChart } from '@repo/design-system/ui/web/live-line-chart';
import { sparklineChart } from '@repo/design-system/ui/web/sparkline-chart';
import { statFlowChart } from '@repo/design-system/ui/web/stat-flow-chart';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: space[4] },
  controls: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  sparkGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
    gap: space[6],
  },
  statRow: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: space[4],
  },
  readout: {
    color: color.fgMuted,
    fontFamily: font.mono,
    fontVariantNumeric: 'tabular-nums',
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
});

function financeLegend<M>(
  h: Html.H<M>,
  items: ReadonlyArray<{ readonly label: string; readonly value: number; readonly color: string }>,
  hoveredIndex: number | null,
  onHover: (index: number | null) => M,
) {
  return h.div
    .class(stylex.props(financeStyles.legend).className)
    .attrs({ role: 'list' })
    .children(
      items.map((item, index) =>
        h.div
          .key(item.label)
          .class(
            stylex.props(
              financeStyles.legendItem,
              hoveredIndex === index && financeStyles.legendHovered,
              hoveredIndex !== null && hoveredIndex !== index && financeStyles.legendFaded,
            ).className,
          )
          .attrs({
            role: 'listitem',
            tabindex: '0',
            'aria-label': `${item.label}: ${Format.groupedInteger(item.value)}`,
          })
          .on('pointerenter', () => onHover(index))
          .on('pointerleave', () => onHover(null))
          .on('focus', () => onHover(index))
          .on('blur', () => onHover(null))
          .children(
            h.span
              .class(stylex.props(financeStyles.legendMarker).className)
              .style({ backgroundColor: item.color }),
            h.span.class(stylex.props(financeStyles.legendLabel).className).children(item.label),
            h.span
              .class(stylex.props(financeStyles.legendValue).className)
              .children(Format.groupedInteger(item.value)),
          ),
      ),
    );
}

const SelectHoverMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});

const syncSparkHover = (index: number | null) => SelectHoverMsg.Hovered({ index });

function modeButtons<M>(
  h: Html.H<M>,
  activeKey: string,
  items: ReadonlyArray<readonly [string, string]>,
  onSelect: (key: string) => M,
) {
  return h.div.class(stylex.props(layout.controls).className).children(
    items.map(([id, label]) =>
      button(h, {
        size: 'sm',
        variant: activeKey === id ? 'primary' : 'outline',
        label,
        onPress: onSelect(id),
      }).key(id),
    ),
  );
}

const CandlestickDemo = Html.component({
  name: 'GalleryChartsCandlestick',
  model: Schema.Struct({
    key: Schema.String,
    replay: Schema.Number,
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: SelectHoverMsg,
}).make({
  init: () => ({ key: 'base', replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.root).className).children(
      modeButtons(
        h,
        model.key,
        [
          ['base', 'Base'],
          ['shuffle', 'Shuffle'],
          ['replay', 'Replay'],
        ],
        (key) => SelectHoverMsg.Selected({ key }),
      ),
      candlestickChart(h, {
        title: 'Daily OHLC price action',
        data:
          model.key === 'shuffle'
            ? CandlestickChartOptions.candlestickDemoDatasets.shuffle
            : CandlestickChartOptions.candlestickDemoDatasets.base,
        revealSignature: String(model.replay),
        legendHoveredIndex: model.hovered,
      }),
      financeLegend(h, CandlestickChartOptions.candlestickDemoLegend, model.hovered, (index) =>
        SelectHoverMsg.Hovered({ index }),
      ),
    ),
});

const ComposedDemo = Html.component({
  name: 'GalleryChartsComposed',
  model: Schema.Struct({
    key: Schema.String,
    replay: Schema.Number,
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: SelectHoverMsg,
}).make({
  init: () => ({ key: 'grouped', replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) =>
      key === 'replay' ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.root).className).children(
      modeButtons(
        h,
        model.key,
        [
          ['grouped', 'Grouped'],
          ['stacked', 'Stacked'],
          ['replay', 'Replay'],
        ],
        (key) => SelectHoverMsg.Selected({ key }),
      ),
      composedChart(h, {
        title: 'Desktop, mobile, and trend traffic',
        data: ComposedChartOptions.composedDemoData,
        bars: ComposedChartOptions.composedDemoBars,
        lines: ComposedChartOptions.composedDemoLines,
        stacked: model.key === 'stacked',
        stackGap: 2,
        revealSignature: String(model.replay),
        legendHoveredIndex: model.hovered,
      }),
      financeLegend(h, ComposedChartOptions.composedDemoLegend, model.hovered, (index) =>
        SelectHoverMsg.Hovered({ index }),
      ),
    ),
});

const LiveMsg = UiSchema.TaggedEnum({
  Tick: {},
  Burst: {},
  Toggled: {},
  WindowChanged: { seconds: Schema.Number },
});

const LiveLineDemo = Html.component({
  name: 'GalleryChartsLiveLine',
  model: Schema.Struct({
    ticks: Schema.Number,
    spikes: Schema.Array(Schema.Number),
    paused: Schema.Boolean,
    windowSeconds: Schema.Number,
  }),
  message: LiveMsg,
}).make({
  init: () => ({ ticks: 0, spikes: [], paused: false, windowSeconds: 30 }),
  update: {
    Tick: ($) => $.evolve({ ticks: $.model.ticks + 1 }),
    Burst: ($) =>
      $.evolve({ ticks: $.model.ticks + 1, spikes: [...$.model.spikes, $.model.ticks + 1] }),
    Toggled: ($) => $.evolve({ paused: !$.model.paused }),
    WindowChanged: ($, { seconds }) => $.evolve({ windowSeconds: seconds }),
  },
  view: (h, model) => {
    const data = LiveLineChartOptions.makeLiveLineSeries(model.ticks, model.spikes);
    return h.div.class(stylex.props(layout.root).className).children(
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, { size: 'sm', variant: 'outline', label: 'Tick', onPress: LiveMsg.Tick() }).key(
          'tick',
        ),
        button(h, { size: 'sm', variant: 'outline', label: 'Burst', onPress: LiveMsg.Burst() }).key(
          'burst',
        ),
        button(h, {
          size: 'sm',
          variant: model.paused ? 'primary' : 'outline',
          label: model.paused ? 'Resume' : 'Pause',
          onPress: LiveMsg.Toggled(),
        }).key('toggle'),
        ...LiveLineChartOptions.liveLineWindows.map((seconds) =>
          button(h, {
            size: 'sm',
            variant: model.windowSeconds === seconds ? 'primary' : 'outline',
            label: `${seconds}s`,
            onPress: LiveMsg.WindowChanged({ seconds }),
          }).key(`win-${seconds}`),
        ),
      ),
      liveLineChart(h, {
        title: 'Live request throughput',
        data,
        value: data.at(-1)?.value ?? 0,
        windowSeconds: model.windowSeconds,
        paused: model.paused,
      }),
    );
  },
});

const sparkCards = [
  { title: 'Line', kind: 'line' as const },
  { title: 'Area', kind: 'area' as const, color: '#34d399' },
  { title: 'Bar', kind: 'bar' as const, color: '#f59e0b' },
  { title: 'End dot', kind: 'line' as const, endDot: true },
  { title: 'Solid area', kind: 'area' as const, fillStyle: 'solid' as const, fillOpacity: 0.15 },
  { title: 'Edge fade', kind: 'line' as const, edgeFade: true },
] as const;

const SparklineDemo = Html.component({
  name: 'GalleryChartsSparkline',
  model: Schema.Struct({ key: Schema.String, hovered: Schema.NullOr(Schema.Number) }),
  message: SelectHoverMsg,
}).make({
  init: () => ({ key: 'base', hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const data =
      model.key === 'shuffle'
        ? SparklineChartOptions.sparklineDemoDatasets.shuffle
        : SparklineChartOptions.sparklineDemoDatasets.base;
    const active = model.hovered === null ? null : (data[model.hovered] ?? null);
    return h.div.class(stylex.props(layout.root).className).children(
      modeButtons(
        h,
        model.key,
        [
          ['base', 'Base'],
          ['shuffle', 'Shuffle'],
        ],
        (key) => SelectHoverMsg.Selected({ key }),
      ),
      h.div
        .class(stylex.props(layout.readout).className)
        .children(active ? `${active.label}: ${active.value}` : 'Hover a sparkline'),
      h.div.class(stylex.props(layout.sparkGrid).className).children(
        sparkCards.map((card) =>
          sparklineChart(h, {
            ...card,
            data,
            hoveredIndex: model.hovered,
            onHoverChange: syncSparkHover,
          }),
        ),
      ),
    );
  },
});

const StatFlowMsg = UiSchema.TaggedEnum({ Selected: { key: Schema.String } });

const StatFlowDemo = Html.component({
  name: 'GalleryChartsStatFlow',
  model: Schema.Struct({ key: Schema.String }),
  message: StatFlowMsg,
}).make({
  init: () => ({ key: 'base' }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const snap = model.key === 'shuffle' ? statFlowDemoDatasets.shuffle : statFlowDemoDatasets.base;
    return h.div.class(stylex.props(layout.root).className).children(
      modeButtons(
        h,
        model.key,
        [
          ['base', 'Base'],
          ['shuffle', 'Shuffle'],
        ],
        (key) => StatFlowMsg.Selected({ key }),
      ),
      h.div.class(stylex.props(layout.statRow).className).children(
        statFlowChart(h, {
          label: 'Revenue',
          value: snap.revenue,
          previousValue: snap.previousRevenue,
          format: 'currency',
          sparkline: snap.revenueSparkline,
          tone: snap.revenue >= snap.previousRevenue ? 'positive' : 'negative',
        }),
        statFlowChart(h, {
          label: 'Visitors',
          value: snap.visitors,
          previousValue: snap.previousVisitors,
          format: 'compact',
          emphasized: true,
          sparkline: snap.visitorsSparkline,
          tone: 'accent',
        }),
        statFlowChart(h, {
          label: 'Rating',
          value: snap.rating,
          previousValue: snap.previousRating,
          format: 'decimal',
          decimals: 1,
          icon: '★',
          suffix: '/5',
          sparkline: snap.ratingSparkline,
          tone: 'warning',
        }),
      ),
    );
  },
});

export function galleryChartsFinance<M>(h: Html.H<M>) {
  return {
    'charts-candlestick': () => CandlestickDemo(h, { key: 'charts-candlestick' }),
    'charts-composed': () => ComposedDemo(h, { key: 'charts-composed' }),
    'charts-live-line': () => LiveLineDemo(h, { key: 'charts-live-line' }),
    'charts-sparkline': () => SparklineDemo(h, { key: 'charts-sparkline' }),
    'charts-stat-flow': () => StatFlowDemo(h, { key: 'charts-stat-flow' }),
  };
}
