import * as Native from '@effect/ui-native/Native';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as CandlestickChartOptions from '@repo/design-system/ui/candlestick-chart-options';
import * as ComposedChartOptions from '@repo/design-system/ui/composed-chart-options';
import * as LiveLineChartOptions from '@repo/design-system/ui/live-line-chart-options';
import { button } from '@repo/design-system/ui/native/button';
import { candlestickChart } from '@repo/design-system/ui/native/candlestick-chart';
import { composedChart } from '@repo/design-system/ui/native/composed-chart';
import { liveLineChart } from '@repo/design-system/ui/native/live-line-chart';
import { sparklineChart } from '@repo/design-system/ui/native/sparkline-chart';
import { statFlowChart } from '@repo/design-system/ui/native/stat-flow-chart';
import { chartsFinance } from '@repo/design-system/ui/native/styles/charts-finance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as SparklineChartOptions from '@repo/design-system/ui/sparkline-chart-options';
import { statFlowDemoDatasets } from '@repo/design-system/ui/stat-flow-chart-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const rootStyle = { gap: 16, width: '100%' } as const;
const controlsStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
const cardsStyle = { gap: 12, width: '100%' } as const;

function financeLegend<M>(
  h: ThemedH<M>,
  items: ReadonlyArray<{ readonly label: string; readonly value: number; readonly color: string }>,
  hoveredIndex: number | null,
  onHover: (index: number | null) => M,
) {
  const s = chartsFinance(h.reads.theme);
  return h.view.style(s.legend.view).children(
    items.map((item, index) =>
      h.view
        .key(item.label)
        .style({
          ...s.legendItem.view,
          ...(hoveredIndex === index ? s.legendHovered.view : {}),
          ...(hoveredIndex !== null && hoveredIndex !== index ? s.legendFaded.view : {}),
        })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${item.label}: ${Format.groupedInteger(item.value)}`)
        .prop('accessibilityState', { selected: hoveredIndex === index })
        .on('press', () => onHover(hoveredIndex === index ? null : index))
        .children(
          h.view.style({ ...s.legendMarker.view, backgroundColor: item.color }),
          h.text.style(s.legendLabel.text).children(item.label),
          h.text.style(s.legendValue.text).children(Format.groupedInteger(item.value)),
        ),
    ),
  );
}

const SelectHoverMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});

const syncSparkHover = (index: number | null) => SelectHoverMsg.Hovered({ index });

const CandlestickDemo = Native.component({
  name: 'GalleryChartsCandlestick',
  reads: Theme.nativeThemeReads,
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
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: SelectHoverMsg.Selected({ key: id }),
          }).key(id),
        ),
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

const ComposedDemo = Native.component({
  name: 'GalleryChartsComposed',
  reads: Theme.nativeThemeReads,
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
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['grouped', 'Grouped'],
            ['stacked', 'Stacked'],
            ['replay', 'Replay'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: SelectHoverMsg.Selected({ key: id }),
          }).key(id),
        ),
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

const LiveLineDemo = Native.component({
  name: 'GalleryChartsLiveLine',
  reads: Theme.nativeThemeReads,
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
    return h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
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

const SparklineDemo = Native.component({
  name: 'GalleryChartsSparkline',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.String, hovered: Schema.NullOr(Schema.Number) }),
  message: SelectHoverMsg,
}).make({
  init: () => ({ key: 'base', hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const s = chartsFinance(h.reads.theme);
    const data =
      model.key === 'shuffle'
        ? SparklineChartOptions.sparklineDemoDatasets.shuffle
        : SparklineChartOptions.sparklineDemoDatasets.base;
    const active = model.hovered === null ? null : (data[model.hovered] ?? null);
    return h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: SelectHoverMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      h.text
        .style(s.tickText.text)
        .children(active ? `${active.label}: ${active.value}` : 'Hover a sparkline'),
      h.view.style(cardsStyle).children(
        sparklineChart(h, {
          title: 'Line',
          kind: 'line',
          data,
          hoveredIndex: model.hovered,
          onHoverChange: syncSparkHover,
        }),
        sparklineChart(h, {
          title: 'Area',
          kind: 'area',
          data,
          color: '#34d399',
          hoveredIndex: model.hovered,
          onHoverChange: syncSparkHover,
        }),
        sparklineChart(h, {
          title: 'Bar',
          kind: 'bar',
          data,
          color: '#f59e0b',
          hoveredIndex: model.hovered,
          onHoverChange: syncSparkHover,
        }),
        sparklineChart(h, {
          title: 'End dot',
          kind: 'line',
          data,
          endDot: true,
          hoveredIndex: model.hovered,
          onHoverChange: syncSparkHover,
        }),
        sparklineChart(h, {
          title: 'Solid area',
          kind: 'area',
          data,
          fillStyle: 'solid',
          fillOpacity: 0.15,
          hoveredIndex: model.hovered,
          onHoverChange: syncSparkHover,
        }),
        sparklineChart(h, {
          title: 'Edge fade',
          kind: 'line',
          data,
          edgeFade: true,
          hoveredIndex: model.hovered,
          onHoverChange: syncSparkHover,
        }),
      ),
    );
  },
});

const StatFlowMsg = UiSchema.TaggedEnum({ Selected: { key: Schema.String } });

const StatFlowDemo = Native.component({
  name: 'GalleryChartsStatFlow',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.String }),
  message: StatFlowMsg,
}).make({
  init: () => ({ key: 'base' }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const snap = model.key === 'shuffle' ? statFlowDemoDatasets.shuffle : statFlowDemoDatasets.base;
    return h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: StatFlowMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      h.view.style(cardsStyle).children(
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

export function galleryChartsFinance<M>(h: ThemedH<M>) {
  return {
    'charts-candlestick': () => CandlestickDemo(h, { key: 'charts-candlestick' }),
    'charts-composed': () => ComposedDemo(h, { key: 'charts-composed' }),
    'charts-live-line': () => LiveLineDemo(h, { key: 'charts-live-line' }),
    'charts-sparkline': () => SparklineDemo(h, { key: 'charts-sparkline' }),
    'charts-stat-flow': () => StatFlowDemo(h, { key: 'charts-stat-flow' }),
  };
}
