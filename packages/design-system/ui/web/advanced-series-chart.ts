import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import type {
  AdvancedSeriesChartOptions,
  AdvancedSeriesLegendOptions,
} from '@repo/design-system/ui/advanced-series-options';
import * as AdvancedSeriesState from '@repo/design-system/ui/advanced-series-state';
import { advancedSeries as styles } from '@repo/design-system/ui/styles/advanced-series';
import * as AdvancedSeriesMount from '@repo/design-system/ui/web/internal/advanced-series-mount';
import * as AdvancedSeriesOverlay from '@repo/design-system/ui/web/internal/advanced-series-overlay';
import { seriesPlot } from '@repo/design-system/ui/web/internal/advanced-series-plot';
import { seriesMotion } from '@repo/design-system/ui/web/internal/advanced-series.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Chart = Html.component(AdvancedSeriesState.advancedSeriesSpec).make({
  ...AdvancedSeriesState.advancedSeriesBehavior,
  view: (h, model) => {
    const scene = Scene.advancedSeriesScene(h.props, model.width, model.height);
    const hover =
      model.hovered >= 0 ? Scene.advancedSeriesHover(scene, model.hovered, model.box) : null;
    const opacities = scene.series.map((series) =>
      Scene.advancedSeriesOpacity(scene, series.index, model.hovered, h.props.legendHoveredIndex),
    );
    const id = h.id('advanced-series');
    return h.div
      .class(stylex.props(styles.plot, seriesMotion.plot).className)
      .onMount(AdvancedSeriesMount.trackSeriesPlot({ kind: h.props.kind }))
      .children(
        seriesPlot(h, scene, opacities, hover, id),
        ...AdvancedSeriesOverlay.axisLayers(h, scene, hover),
        ...AdvancedSeriesOverlay.hoverLayers(h, scene, hover, id),
      );
  },
});

/**
 * A time-series line or area chart, as the source's `LineChart` and
 * `AreaChart`: a faded grid, the series sweeping in, and on hover a
 * crosshair, a dot per series, a tooltip and a rolling date pill.
 */
export function advancedSeriesChart<M>(h: Html.H<M>, options: AdvancedSeriesChartOptions) {
  return Chart(h, { key: options.title, props: AdvancedSeriesState.advancedSeriesProps(options) });
}

/** The rows under the chart: hovering or focusing one dims the other series and rows. */
export function advancedSeriesLegend<M>(h: Html.H<M>, options: AdvancedSeriesLegendOptions<M>) {
  const hovered = options.hoveredIndex ?? null;
  const hover = (index: number | null) => () => options.onHoverChange?.(index);
  return h.div
    .class(stylex.props(styles.legend).className, 'legend-container')
    .attrs({ role: 'list' })
    .children(
      options.items.map((item, index) =>
        h.div
          .key(item.label)
          .class(
            stylex.props(
              styles.legendItem,
              hovered === index && styles.legendHovered,
              hovered !== null && hovered !== index && styles.legendFaded,
            ).className,
          )
          .attrs({
            role: 'listitem',
            tabindex: '0',
            'aria-label': `${item.label}: ${Format.groupedInteger(item.value)}`,
          })
          .on('pointerenter', hover(index))
          .on('pointerleave', hover(null))
          .on('focus', hover(index))
          .on('blur', hover(null))
          .children(
            h.div
              .class(stylex.props(styles.legendMarker).className)
              .style({ backgroundColor: item.color }),
            h.span.class(stylex.props(styles.legendLabel).className).children(item.label),
            h.span
              .class(stylex.props(styles.legendValue).className)
              .children(Format.groupedInteger(item.value)),
          ),
      ),
    );
}
