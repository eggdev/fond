import { Animation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scene from '@repo/design-system/ui/advanced-cartesian/scene';
import type { AdvancedSeriesScene } from '@repo/design-system/ui/advanced-cartesian/scene';
import type {
  AdvancedSeriesChartOptions,
  AdvancedSeriesLegendOptions,
} from '@repo/design-system/ui/advanced-series-options';
import * as AdvancedSeriesState from '@repo/design-system/ui/advanced-series-state';
import * as AdvancedSeriesOverlay from '@repo/design-system/ui/native/internal/advanced-series-overlay';
import * as AdvancedSeriesPlot from '@repo/design-system/ui/native/internal/advanced-series-plot';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { advancedSeries } from '@repo/design-system/ui/native/styles/advanced-series';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  ...AdvancedSeriesState.advancedSeriesMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});
type H = ThemedH<typeof Message.Type>;

const margin = Scene.advancedSeriesMargin;
const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
/** The source's 1.1 s reveal and 0.4 s dims; under reduced motion both happen at once. */
const revealCurve = Animation.timing({ duration: 1100, easing: AdvancedSeriesOverlay.sweep });
const dimCurve = Animation.timing({ duration: 400 });

/** The series sweep in from the left: the clip moves right while its content holds still. */
function reveal(h: H, scene: AdvancedSeriesScene, reduced: boolean) {
  const outer = h.view.key('reveal').style({ ...fill, overflow: 'hidden' });
  const inner = h.view.style({
    position: 'absolute',
    top: 0,
    left: 0,
    width: scene.width,
    height: scene.height,
  });
  if (reduced) {
    return { outer, inner };
  }
  return {
    outer: outer.pipe(
      Animation.style({ transform: [{ translateX: 0 }] }, revealCurve, {
        transform: [{ translateX: -scene.width }],
      }),
    ),
    inner: inner.pipe(
      Animation.style({ transform: [{ translateX: 0 }] }, revealCurve, {
        transform: [{ translateX: scene.width }],
      }),
    ),
  };
}

function step(index: number, action: string, count: number) {
  if (action === 'decrement') {
    return index <= 0 ? 0 : index - 1;
  }
  return Math.min(count - 1, index + 1);
}

const Chart = Native.component({
  ...AdvancedSeriesState.advancedSeriesSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  ...AdvancedSeriesState.advancedSeriesBehavior,
  update: {
    ...AdvancedSeriesState.advancedSeriesBehavior.update,
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = Scene.advancedSeriesScene($.props, $.model.width, $.model.height);
      return $.evolve({
        hovered: Scene.advancedSeriesIndexAt(
          scene,
          x * scene.width - margin,
          y * scene.height - margin,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const reduced = t.reducedMotion === true;
    const scene = Scene.advancedSeriesScene(h.props, model.width, model.height);
    const hover = model.hovered >= 0 ? Scene.advancedSeriesHover(scene, model.hovered, 0) : null;
    const clip = reveal(h, scene, reduced);
    const range = `${scene.labels[0] ?? ''} to ${scene.labels.at(-1) ?? ''}`;
    const plot =
      model.width > 0
        ? [
            AdvancedSeriesPlot.seriesSurface(scene, 'grid').children(
              AdvancedSeriesPlot.gridShapes(scene, t),
            ),
            clip.outer.children(
              clip.inner.children(
                scene.series.map((series) =>
                  h.view
                    .key(series.key)
                    .style(fill)
                    .pipe(
                      Animation.style(
                        {
                          opacity: Scene.advancedSeriesOpacity(
                            scene,
                            series.index,
                            model.hovered,
                            h.props.legendHoveredIndex,
                          ),
                        },
                        reduced ? Animation.immediate : dimCurve,
                      ),
                    )
                    .children(
                      AdvancedSeriesPlot.seriesSurface(scene, 'series').children(
                        AdvancedSeriesPlot.seriesShapes(scene, series),
                      ),
                    ),
                ),
              ),
            ),
            ...(hover
              ? [
                  AdvancedSeriesPlot.seriesSurface(scene, 'hover').children(
                    AdvancedSeriesPlot.hoverShapes(scene, hover, t),
                  ),
                ]
              : []),
            ...AdvancedSeriesOverlay.axisViews(h, scene, hover),
            ...(hover ? AdvancedSeriesOverlay.hoverViews(h, scene, hover) : []),
          ]
        : [];
    return h.view
      .style({ ...advancedSeries(t).plot.view, aspectRatio: 2 })
      .on('layout', ({ layout }) => Message.Resized({ width: layout.width, height: layout.height }))
      .children(
        ...plot,
        h.view
          .key('touch')
          .ref(ChartTouch.chartTouchSurface)
          .style(fill)
          .prop('accessible', true)
          .prop('accessibilityRole', 'adjustable')
          .prop('accessibilityLabel', h.props.title)
          .prop('accessibilityValue', { text: hover ? Scene.advancedSeriesSummary(hover) : range })
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('press', ({ x, y }) => Message.Touched({ x, y }))
          .on('accessibilityAction', ({ actionName }) =>
            Message.Hovered({ index: step(model.hovered, actionName, scene.xs.length) }),
          )
          .on('pointerMove', ({ offsetX, offsetY }) =>
            Message.Hovered({
              index: Scene.advancedSeriesIndexAt(scene, offsetX - margin, offsetY - margin),
            }),
          )
          .on('pointerLeave', Message.Hovered({ index: -1 })),
      );
  },
});

/**
 * A time-series line or area chart. A tap or a drag inspects the nearest day,
 * and a screen reader steps through the days with swipes.
 */
export function advancedSeriesChart<M>(h: ThemedH<M>, options: AdvancedSeriesChartOptions) {
  return Chart(h, { key: options.title, props: AdvancedSeriesState.advancedSeriesProps(options) });
}

/** The rows under the chart: pressing one dims the other series and rows, pressing it again clears. */
export function advancedSeriesLegend<M>(h: ThemedH<M>, options: AdvancedSeriesLegendOptions<M>) {
  const s = advancedSeries(h.reads.theme);
  const hovered = options.hoveredIndex ?? null;
  return h.view.style(s.legend.view).children(
    options.items.map((item, index) =>
      h.view
        .key(item.label)
        .style({
          ...s.legendItem.view,
          ...(hovered === index ? s.legendHovered.view : {}),
          ...(hovered !== null && hovered !== index ? s.legendFaded.view : {}),
        })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${item.label}: ${Format.groupedInteger(item.value)}`)
        .prop('accessibilityState', { selected: hovered === index })
        .on('press', () => options.onHoverChange?.(hovered === index ? null : index))
        .children(
          h.view.style({ ...s.legendMarker.view, backgroundColor: item.color }),
          h.text.style(s.legendLabel.text).children(item.label),
          h.text.style(s.legendValue.text).children(Format.groupedInteger(item.value)),
        ),
    ),
  );
}
