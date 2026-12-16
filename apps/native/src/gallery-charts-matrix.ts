import * as Native from '@effect/ui-native/Native';
import * as FunnelChartOptions from '@repo/design-system/ui/funnel-chart-options';
import * as HeatmapChartOptions from '@repo/design-system/ui/heatmap-chart-options';
import { button } from '@repo/design-system/ui/native/button';
import { funnelChart } from '@repo/design-system/ui/native/funnel-chart';
import { heatmapChart } from '@repo/design-system/ui/native/heatmap-chart';
import { scatterChart } from '@repo/design-system/ui/native/scatter-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as ScatterChartOptions from '@repo/design-system/ui/scatter-chart-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const rootStyle = { gap: 16, width: '100%' } as const;
const controlsStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

const ToggleMsg = UiSchema.TaggedEnum({ Toggled: {} });
const KeyMsg = UiSchema.TaggedEnum({ Selected: { key: Schema.String } });
const ScatterKeyMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(ScatterChartOptions.scatterDemoKeys) },
});
const FunnelKeyMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(FunnelChartOptions.funnelDemoKeys) },
});

const ChartsHeatmapDemo = Native.component({
  name: 'GalleryChartsHeatmap',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ seed: Schema.Number }),
  message: ToggleMsg,
}).make({
  init: () => ({ seed: 0 }),
  update: { Toggled: ($) => $.evolve({ seed: 1 - $.model.seed }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Next data',
          onPress: ToggleMsg.Toggled(),
        }),
      ),
      heatmapChart(h, {
        title: 'Activity heatmap',
        data:
          HeatmapChartOptions.heatmapDemoDatasets[model.seed] ??
          HeatmapChartOptions.heatmapDemoDatasets[0],
        showLegend: true,
      }),
    ),
});

const ChartsHeatmapHoverDemo = Native.component({
  name: 'GalleryChartsHeatmapHover',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ quarters: Schema.Boolean }),
  message: ToggleMsg,
}).make({
  init: () => ({ quarters: false }),
  update: { Toggled: ($) => $.evolve({ quarters: !$.model.quarters }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        button(h, {
          size: 'sm',
          variant: model.quarters ? 'primary' : 'outline',
          label: 'Toggle quarters',
          onPress: ToggleMsg.Toggled(),
        }),
      ),
      heatmapChart(h, {
        title: 'Activity heatmap hover',
        data: HeatmapChartOptions.heatmapDemoDatasets[0],
        showLegend: true,
        activeScale: 1.6,
        inactiveScale: 0.8,
        inactiveOpacity: 0.35,
        separator: model.quarters
          ? { kind: 'quarter', spacing: 10, showLabels: true, strokeStyle: 'solid' }
          : { kind: 'every', every: 4, spacing: 6, strokeStyle: 'dashed' },
      }),
    ),
});

const ChartsHeatmapLoadingDemo = Native.component({
  name: 'GalleryChartsHeatmapLoading',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ status: Schema.String }),
  message: KeyMsg,
}).make({
  init: () => ({ status: 'loading' }),
  update: { Selected: ($, { key }) => $.evolve({ status: key }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['ready', 'Ready'],
            ['loading', 'Loading'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.status === id ? 'primary' : 'outline',
            label,
            onPress: KeyMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      heatmapChart(h, {
        title: 'Activity heatmap loading',
        data: HeatmapChartOptions.heatmapDemoDatasets[0],
        loadingLabel: 'Loading',
        status: model.status === 'ready' ? 'ready' : 'loading',
      }),
    ),
});

const ChartsScatterDemo = Native.component({
  name: 'GalleryChartsScatter',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.Literals(ScatterChartOptions.scatterDemoKeys) }),
  message: ScatterKeyMsg,
}).make({
  init: () => ({ key: 'base' as const }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) =>
    h.view.style(rootStyle).children(
      h.view.style(controlsStyle).children(
        (
          [
            ['base', 'Base'],
            ['shuffle', 'Shuffle'],
            ['rescale', 'Rescale'],
          ] as const
        ).map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'outline',
            label,
            onPress: ScatterKeyMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      scatterChart(h, {
        title: 'Scatter plot',
        aspectRatio: 3,
        data: ScatterChartOptions.scatterDemoDatasets[model.key],
        series: ScatterChartOptions.scatterDemoSeries,
        legend: ScatterChartOptions.scatterDemoLegend,
        showGrid: true,
      }),
    ),
});

const ChartsScatterJitterDemo = Native.component({
  name: 'GalleryChartsScatterJitter',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.style(rootStyle).children(
      scatterChart(h, {
        title: 'Jitter scatter plot',
        aspectRatio: 3,
        data: ScatterChartOptions.scatterJitterData,
        series: ScatterChartOptions.scatterJitterSeries,
        jitter: { x: 0.6, y: 4, seed: 3 },
        xLabelFormat: 'month',
        showGrid: true,
      }),
    ),
});

const ChartsFunnelDemo = Native.component({
  name: 'GalleryChartsFunnel',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.Literals(FunnelChartOptions.funnelDemoKeys) }),
  message: FunnelKeyMsg,
}).make({
  init: () => ({ key: 'base' as const }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const data = FunnelChartOptions.funnelDemoDatasets[model.key];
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
            onPress: FunnelKeyMsg.Selected({ key: id }),
          }).key(id),
        ),
      ),
      funnelChart(h, {
        title: 'Conversion funnel',
        data,
        edges: 'curved',
      }),
      funnelChart(h, {
        title: 'Pipeline funnel',
        data: FunnelChartOptions.funnelGradientStages,
        edges: 'straight',
        grid: true,
        striped: true,
        labelAlign: 'start',
        labelLayout: 'grouped',
      }),
      funnelChart(h, {
        title: 'Vertical funnel',
        data,
        orientation: 'vertical',
        edges: 'straight',
        gap: 8,
        labelLayout: 'grouped',
        showPercentage: false,
      }),
    );
  },
});

/**
 * Native gallery routes for heatmap, scatter, and funnel charts.
 * @public
 */
export function galleryChartsMatrix<M>(h: ThemedH<M>) {
  return {
    'charts-heatmap': () => ChartsHeatmapDemo(h, { key: 'charts-heatmap' }),
    'charts-heatmap-hover': () => ChartsHeatmapHoverDemo(h, { key: 'charts-heatmap-hover' }),
    'charts-heatmap-loading': () => ChartsHeatmapLoadingDemo(h, { key: 'charts-heatmap-loading' }),
    'charts-scatter': () => ChartsScatterDemo(h, { key: 'charts-scatter' }),
    'charts-scatter-jitter': () => ChartsScatterJitterDemo(h, { key: 'charts-scatter-jitter' }),
    'charts-funnel': () => ChartsFunnelDemo(h, { key: 'charts-funnel' }),
  };
}
