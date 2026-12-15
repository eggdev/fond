import * as AdvancedRadarChartOptions from '@repo/design-system/ui/advanced-radar-chart-options';
import * as ChoroplethChartOptions from '@repo/design-system/ui/choropleth-chart-options';
import * as RingChartOptions from '@repo/design-system/ui/ring-chart-options';
import * as SankeyChartOptions from '@repo/design-system/ui/sankey-chart-options';
import * as SunburstChartOptions from '@repo/design-system/ui/sunburst-chart-options';
import { advancedPieLegend } from '@repo/design-system/ui/web/advanced-pie-legend';
import { advancedRadarChart } from '@repo/design-system/ui/web/advanced-radar-chart';
import { button } from '@repo/design-system/ui/web/button';
import { choroplethChart } from '@repo/design-system/ui/web/choropleth-chart';
import { ringChart } from '@repo/design-system/ui/web/ring-chart';
import { sankeyChart } from '@repo/design-system/ui/web/sankey-chart';
import { sunburstChart } from '@repo/design-system/ui/web/sunburst-chart';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: 24 },
  actions: { display: 'flex', gap: 8 },
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 40 },
  top: { display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: 40 },
});
const Dataset = Schema.Literals(['base', 'shuffle']);
const Hovered = Schema.NullOr(Schema.Number);

/** The toggles above a chart: small outline buttons, as the source's. */
const actions = <M>(h: Html.H<M>, items: ReadonlyArray<{ label: string; onPress: M }>) =>
  h.div
    .class(stylex.props(styles.actions).className)
    .children(
      items.map((item) =>
        button(h, { label: item.label, variant: 'outline', size: 'sm', onPress: item.onPress }).key(
          item.label,
        ),
      ),
    );
const datasetActions = <M>(h: Html.H<M>, select: (key: 'base' | 'shuffle') => M) =>
  actions(h, [
    { label: 'Base', onPress: select('base') },
    { label: 'Shuffle', onPress: select('shuffle') },
  ]);

const RadarMessage = UiSchema.TaggedEnum({
  Selected: { key: Dataset },
  Hovered: { index: Hovered },
});
const hoverRadar = (index: number | null) => RadarMessage.Hovered({ index });
const Radar = Html.component({
  name: 'GalleryChartsRadar',
  model: Schema.Struct({ key: Dataset, hovered: Hovered }),
  message: RadarMessage,
}).make({
  init: () => ({ key: 'base' as const, hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const data =
      model.key === 'base'
        ? AdvancedRadarChartOptions.advancedRadarData
        : AdvancedRadarChartOptions.advancedRadarShuffleData;
    return h.div.class(stylex.props(styles.root).className).children(
      datasetActions(h, (key) => RadarMessage.Selected({ key })),
      h.div.class(stylex.props(styles.row).className).children(
        advancedRadarChart(h, {
          data,
          size: 320,
          hoveredIndex: model.hovered,
          onHoverChange: hoverRadar,
          ariaLabel: 'Vehicle comparison',
        }),
        advancedRadarChart(h, {
          data,
          size: 200,
          levels: 3,
          margin: 40,
          showPoints: false,
          hoveredIndex: model.hovered,
          onHoverChange: hoverRadar,
          ariaLabel: 'Mini vehicle radar',
        }),
        advancedPieLegend(h, {
          items: data.map((item) => ({
            label: item.label,
            value: Math.round(
              Object.values(item.values).reduce((sum, value) => sum + value, 0) /
                Object.keys(item.values).length,
            ),
            color: item.color,
          })),
          hoveredIndex: model.hovered,
          onHoverChange: hoverRadar,
        }),
      ),
    );
  },
});

const RingMessage = UiSchema.TaggedEnum({
  Selected: { key: Dataset },
  Hovered: { index: Hovered },
});
const hoverRing = (index: number | null) => RingMessage.Hovered({ index });
const Ring = Html.component({
  name: 'GalleryChartsRing',
  model: Schema.Struct({ key: Dataset, hovered: Hovered }),
  message: RingMessage,
}).make({
  init: () => ({ key: 'base' as const, hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const data =
      model.key === 'base' ? RingChartOptions.ringData : RingChartOptions.ringShuffleData;
    const active = model.hovered === null ? undefined : data[model.hovered];
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const shared = { data, hoveredIndex: model.hovered, onHoverChange: hoverRing };
    return h.div.class(stylex.props(styles.root).className).children(
      datasetActions(h, (key) => RingMessage.Selected({ key })),
      h.div.class(stylex.props(styles.row).className).children(
        ringChart(h, {
          ...shared,
          size: 260,
          baseInnerRadius: 60,
          glow: true,
          ariaLabel: 'Daily activity rings',
          center: {
            label: active?.label ?? 'Total',
            value: String(active?.value ?? total),
            variant: 'stacked',
            strong: active !== undefined,
          },
        }),
        ringChart(h, {
          ...shared,
          size: 160,
          baseInnerRadius: 30,
          ringGap: 4,
          strokeWidth: 10,
          lineCap: 'butt',
          ariaLabel: 'Flat-cap activity rings',
        }),
        ringChart(h, {
          ...shared,
          size: 120,
          baseInnerRadius: 24,
          ringGap: 4,
          strokeWidth: 8,
          ariaLabel: 'Mini activity rings',
        }),
        advancedPieLegend(h, {
          items: data.map((item) => ({
            label: item.label,
            value: item.value,
            color: item.color ?? '',
          })),
          hoveredIndex: model.hovered,
          onHoverChange: hoverRing,
        }),
      ),
    );
  },
});

const HighlightSchema = Schema.NullOr(
  Schema.Struct({ kind: Schema.Literals(['node', 'link']), index: Schema.Number }),
);
const SankeyMessage = UiSchema.TaggedEnum({
  Selected: { key: Dataset },
  Highlighted: { highlight: HighlightSchema },
});
const SankeyModel = Schema.Struct({ key: Dataset, highlight: HighlightSchema });
const Sankey = Html.component({
  name: 'GalleryChartsSankey',
  model: SankeyModel,
  message: SankeyMessage,
}).make({
  init: (): typeof SankeyModel.Type => ({ key: 'base', highlight: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Highlighted: ($, { highlight }) => $.evolve({ highlight }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(styles.root).className).children(
      datasetActions(h, (key) => SankeyMessage.Selected({ key })),
      sankeyChart(h, {
        data:
          model.key === 'base'
            ? SankeyChartOptions.sankeyData
            : SankeyChartOptions.sankeyShuffleData,
        highlight: model.highlight,
        onHighlightChange: (highlight) => SankeyMessage.Highlighted({ highlight }),
        ariaLabel: 'Visitor flow from sources to outcomes',
      }),
    ),
});

const SunburstMessage = UiSchema.TaggedEnum({
  Selected: { key: Dataset },
  Hovered: { index: Hovered },
  Focused: { id: Schema.String },
});
const Sunburst = Html.component({
  name: 'GalleryChartsSunburst',
  model: Schema.Struct({ key: Dataset, focusId: Schema.String, hovered: Hovered }),
  message: SunburstMessage,
}).make({
  init: () => ({ key: 'base' as const, focusId: 'Revenue', hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Focused: ($, { id }) => $.evolve({ focusId: id, hovered: null }),
  },
  view: (h, model) => {
    const shared = {
      data:
        model.key === 'base'
          ? SunburstChartOptions.sunburstData
          : SunburstChartOptions.sunburstShuffleData,
      focusId: model.focusId,
      hoveredIndex: model.hovered,
      onHoverChange: (index: number | null) => SunburstMessage.Hovered({ index }),
      onFocusChange: (id: string) => SunburstMessage.Focused({ id }),
    };
    return h.div.class(stylex.props(styles.root).className).children(
      datasetActions(h, (key) => SunburstMessage.Selected({ key })),
      h.div.class(stylex.props(styles.top).className).children(
        sunburstChart(h, { ...shared, size: 420, ariaLabel: 'Revenue breakdown' }),
        sunburstChart(h, {
          ...shared,
          size: 240,
          showLabels: false,
          showBreadcrumb: false,
          ariaLabel: 'Compact revenue split',
        }),
      ),
    );
  },
});

const ChoroplethMessage = UiSchema.TaggedEnum({
  Next: {},
  Reset: {},
  Hovered: { index: Hovered },
  Selected: { id: Schema.NullOr(Schema.String) },
});
const ChoroplethModel = Schema.Struct({
  set: Schema.Literals(['value', 'next']),
  hovered: Hovered,
  selectedId: Schema.NullOr(Schema.String),
});
const Choropleth = Html.component({
  name: 'GalleryChartsChoropleth',
  model: ChoroplethModel,
  message: ChoroplethMessage,
}).make({
  init: (): typeof ChoroplethModel.Type => ({ set: 'value', hovered: null, selectedId: null }),
  update: {
    Next: ($) =>
      $.evolve({ set: $.model.set === 'value' ? ('next' as const) : ('value' as const) }),
    Reset: ($) => $.evolve({ hovered: null, selectedId: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Selected: ($, { id }) => $.evolve({ selectedId: id }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(styles.root).className).children(
      actions(h, [
        { label: 'Next data', onPress: ChoroplethMessage.Next() },
        { label: 'Reset zoom', onPress: ChoroplethMessage.Reset() },
      ]),
      choroplethChart(h, {
        data: ChoroplethChartOptions.choroplethDataset(model.set),
        width: 880,
        valueLabel: 'Value',
        hoveredIndex: model.hovered,
        selectedId: model.selectedId,
        onHoverChange: (index) => ChoroplethMessage.Hovered({ index }),
        onSelectChange: (id) => ChoroplethMessage.Selected({ id }),
        ariaLabel: 'Regional values',
      }),
    ),
});

export function galleryChartsSpecialty<M>(h: Html.H<M>) {
  return {
    'charts-radar': () => Radar(h, { key: 'charts-radar' }),
    'charts-ring': () => Ring(h, { key: 'charts-ring' }),
    'charts-sankey': () => Sankey(h, { key: 'charts-sankey' }),
    'charts-sunburst': () => Sunburst(h, { key: 'charts-sunburst' }),
    'charts-choropleth': () => Choropleth(h, { key: 'charts-choropleth' }),
  };
}
