import * as Native from '@effect/ui-native/Native';
import * as AdvancedSeriesOptions from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import * as AdvancedSeriesChart from '@repo/design-system/ui/native/advanced-series-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  Hovered: { index: Schema.NullOr(Schema.Number) },
});

/** The source demo: the chart over its legend, where pressing a row dims the other series. */
const Demo = Native.component({
  name: 'GalleryAdvancedSeries',
  reads: Theme.nativeThemeReads,
  props: Schema.Struct({ name: Schema.Literals(AdvancedSeriesOptions.advancedSeriesNames) }),
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.Number) }),
  message: Message,
}).make({
  init: () => ({ hovered: null }),
  update: {
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const demo = AdvancedSeriesOptions.advancedSeriesDemos[h.props.name];
    return h.view.style({ gap: 16, width: '100%' }).children(
      AdvancedSeriesChart.advancedSeriesChart(h, {
        kind: demo.kind,
        title: demo.title,
        data: demo.data,
        series: demo.series,
        legendHoveredIndex: model.hovered,
      }),
      AdvancedSeriesChart.advancedSeriesLegend(h, {
        items: demo.legend,
        hoveredIndex: model.hovered,
        onHoverChange: (index) => Message.Hovered({ index }),
      }),
    );
  },
});
export function galleryAdvancedSeries<M>(h: ThemedH<M>) {
  return {
    'charts-line': () => Demo(h, { key: 'charts-line', props: { name: 'charts-line' } }),
    'charts-area': () => Demo(h, { key: 'charts-area', props: { name: 'charts-area' } }),
  };
}
