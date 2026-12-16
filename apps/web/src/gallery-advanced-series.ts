import * as AdvancedSeriesOptions from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import { space } from '@repo/design-system/ui/tokens.stylex';
import * as AdvancedSeriesChart from '@repo/design-system/ui/web/advanced-series-chart';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: space[4] },
});
const Message = UiSchema.TaggedEnum({
  Hovered: { index: Schema.NullOr(Schema.Number) },
});

/** The source demo: the chart over its legend, where hovering a row dims the other series. */
const Demo = Html.component({
  name: 'GalleryAdvancedSeries',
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
    return h.div.class(stylex.props(styles.root).className).children(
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
export function galleryAdvancedSeries<M>(h: Html.H<M>) {
  return {
    'charts-line': () => Demo(h, { key: 'charts-line', props: { name: 'charts-line' } }),
    'charts-area': () => Demo(h, { key: 'charts-area', props: { name: 'charts-area' } }),
  };
}
