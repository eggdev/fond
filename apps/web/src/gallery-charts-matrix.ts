import * as FunnelChartOptions from '@repo/design-system/ui/funnel-chart-options';
import * as HeatmapChartOptions from '@repo/design-system/ui/heatmap-chart-options';
import * as ScatterChartOptions from '@repo/design-system/ui/scatter-chart-options';
import { space } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { funnelChart } from '@repo/design-system/ui/web/funnel-chart';
import { heatmapChart } from '@repo/design-system/ui/web/heatmap-chart';
import { scatterChart } from '@repo/design-system/ui/web/scatter-chart';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: space[4], width: '100%' },
  controls: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  funnelRow: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: space[6],
  },
  funnelMainCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    flex: 1,
    minWidth: 'calc(var(--spacing) * 72)',
  },
  funnelSideCol: {
    width: 'calc(var(--spacing) * 56)',
  },
});

const ToggleMsg = UiSchema.TaggedEnum({ Toggled: {} });
const KeyMsg = UiSchema.TaggedEnum({ Selected: { key: Schema.String } });
const ScatterKeyMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(ScatterChartOptions.scatterDemoKeys) },
});
const FunnelKeyMsg = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(FunnelChartOptions.funnelDemoKeys) },
});

const ChartsHeatmapDemo = Html.component({
  name: 'GalleryChartsHeatmap',
  model: Schema.Struct({ seed: Schema.Number }),
  message: ToggleMsg,
}).make({
  init: () => ({ seed: 0 }),
  update: { Toggled: ($) => $.evolve({ seed: 1 - $.model.seed }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.controls).className).children(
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

const ChartsHeatmapHoverDemo = Html.component({
  name: 'GalleryChartsHeatmapHover',
  model: Schema.Struct({ quarters: Schema.Boolean }),
  message: ToggleMsg,
}).make({
  init: () => ({ quarters: false }),
  update: { Toggled: ($) => $.evolve({ quarters: !$.model.quarters }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.controls).className).children(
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

const ChartsHeatmapLoadingDemo = Html.component({
  name: 'GalleryChartsHeatmapLoading',
  model: Schema.Struct({ status: Schema.String }),
  message: KeyMsg,
}).make({
  init: () => ({ status: 'loading' }),
  update: { Selected: ($, { key }) => $.evolve({ status: key }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.controls).className).children(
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

const ChartsScatterDemo = Html.component({
  name: 'GalleryChartsScatter',
  model: Schema.Struct({ key: Schema.Literals(ScatterChartOptions.scatterDemoKeys) }),
  message: ScatterKeyMsg,
}).make({
  init: () => ({ key: 'base' as const }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.controls).className).children(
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

const ChartsScatterJitterDemo = Html.component({
  name: 'GalleryChartsScatterJitter',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(styles.root).className).children(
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

const ChartsFunnelDemo = Html.component({
  name: 'GalleryChartsFunnel',
  model: Schema.Struct({ key: Schema.Literals(FunnelChartOptions.funnelDemoKeys) }),
  message: FunnelKeyMsg,
}).make({
  init: () => ({ key: 'base' as const }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const data = FunnelChartOptions.funnelDemoDatasets[model.key];
    return h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.controls).className).children(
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
      h.div.class(stylex.props(styles.funnelRow).className).children(
        h.div.class(stylex.props(styles.funnelMainCol).className).children(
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
        ),
        h.div.class(stylex.props(styles.funnelSideCol).className).children(
          funnelChart(h, {
            title: 'Vertical funnel',
            data,
            orientation: 'vertical',
            edges: 'straight',
            gap: 8,
            labelLayout: 'grouped',
            showPercentage: false,
          }),
        ),
      ),
    );
  },
});

/**
 * Web gallery routes for heatmap, scatter, and funnel charts.
 * @public
 */
export function galleryChartsMatrix<M>(h: Html.H<M>) {
  return {
    'charts-heatmap': () => ChartsHeatmapDemo(h, { key: 'charts-heatmap' }),
    'charts-heatmap-hover': () => ChartsHeatmapHoverDemo(h, { key: 'charts-heatmap-hover' }),
    'charts-heatmap-loading': () => ChartsHeatmapLoadingDemo(h, { key: 'charts-heatmap-loading' }),
    'charts-scatter': () => ChartsScatterDemo(h, { key: 'charts-scatter' }),
    'charts-scatter-jitter': () => ChartsScatterJitterDemo(h, { key: 'charts-scatter-jitter' }),
    'charts-funnel': () => ChartsFunnelDemo(h, { key: 'charts-funnel' }),
  };
}
