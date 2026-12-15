import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { studioKit } from '@repo/design-system/ui/native/styles/studio-kit';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioPlanDonutOptions } from '@repo/design-system/ui/studio-charts-options';
import * as StudioChartsScene from '@repo/design-system/ui/studio-charts-scene';
import type { DonutScene } from '@repo/design-system/ui/studio-charts-scene';
import { Users } from 'lucide';

const tabular = { fontVariant: ['tabular-nums'] } as const;

function surface(scene: DonutScene) {
  return ChartSvg.chartSurface
    .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
    .prop('vbWidth', StudioChartsScene.DONUT_SIZE)
    .prop('vbHeight', StudioChartsScene.DONUT_SIZE)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      scene.slices.flatMap((slice) =>
        slice.rings.map((item) =>
          ChartSvg.chartPath
            .key(item.key)
            .prop('d', item.d)
            .prop('fill', 'none')
            .prop('stroke', slice.color)
            .prop('strokeOpacity', item.opacity)
            .prop('strokeWidth', slice.lit ? scene.dot + 0.8 : scene.dot)
            .prop('strokeDasharray', [scene.dot, scene.gapDash]),
        ),
      ),
    );
}

const Control = Native.component({
  ...StudioChartsOptions.donutSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: StudioChartsScene.donutState.init,
  update: {
    ...StudioChartsScene.donutState.update,
    Touched: ($, m) => $.run(ChartTouch.locateChartTouch.make({ x: m.x, y: m.y })),
    Located: ($, m) => {
      const items = StudioChartsOptions.rangeOf($.props.ranges, $.model.range)?.items ?? [];
      const index = StudioChartsScene.sliceAt(
        m.x,
        m.y,
        items.map((item) => item.value),
      );
      return index === -1
        ? $.evolve({ hover: -1 })
        : StudioChartsScene.donutState.update.Pinned(
            $,
            StudioChartsOptions.DonutMessage.Pinned({ index }),
          );
    },
  },
  view: (h, model) => {
    const { title, totalLabel, ranges, className } = h.props;
    const t = h.reads.theme;
    const s = studioKit(t);
    const range = StudioChartsOptions.rangeOf(ranges, model.range);
    if (!range) {
      return h.view.prop('className', className).style(s.stack.view);
    }
    const lit = model.hover >= 0 ? model.hover : model.pin;
    const scene = StudioChartsScene.donutScene({ range, lit });
    const values = range.items.map((item) => item.value);
    return h.view
      .prop('className', className)
      .style(s.stack.view)
      .children(
        h.view
          .key('head')
          .style(s.card.view)
          .children(
            h.view
              .style(s.titleRow.view)
              .children(
                h.view
                  .style(s.titleLeft.view)
                  .children(
                    h.text.style(s.title.text).children(title),
                    icon(h, { icon: Users, size: 14, color: t.fgMuted }),
                  ),
                h.text.style(s.caption.text).children(range.caption),
              ),
            h.view
              .style(s.figures.view)
              .children(
                h.text
                  .style({ ...s.total.text, ...tabular })
                  .children(StudioChartsOptions.formatCount(scene.total)),
                h.text.style(s.caption.text).children(totalLabel),
              ),
          ),
        h.view
          .key('body')
          .style({ ...s.card.view, ...s.donutBody.view })
          .children(
            h.view
              .style(s.donutRing.view)
              .on('layout', ({ layout }) =>
                StudioChartsOptions.DonutMessage.Resized({
                  width: layout.width,
                  height: layout.height,
                }),
              )
              .children(
                surface(scene),
                h.view
                  .key('touch')
                  .ref(ChartTouch.chartTouchSurface)
                  .style(s.fill.view)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'image')
                  .prop('accessibilityLabel', title)
                  .prop(
                    'accessibilityHint',
                    'Press a slice to keep it lit. The legend lists each plan.',
                  )
                  .on('press', ({ x, y }) => StudioChartsOptions.DonutMessage.Touched({ x, y }))
                  .on('pointerMove', ({ offsetX, offsetY }) =>
                    StudioChartsOptions.DonutMessage.Hovered({
                      index: StudioChartsScene.sliceAt(
                        offsetX / Math.max(1, model.width),
                        offsetY / Math.max(1, model.height),
                        values,
                      ),
                    }),
                  )
                  .on('pointerLeave', StudioChartsOptions.DonutMessage.Hovered({ index: -1 })),
              ),
            h.view.style(s.legend.view).children(
              scene.slices.map((slice) =>
                Pressable(h, {
                  onPress: StudioChartsOptions.DonutMessage.Pinned({ index: slice.index }),
                })
                  .key(`${model.range}-${slice.index}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop(
                    'accessibilityLabel',
                    `${slice.label}, ${StudioChartsOptions.formatCount(slice.value)}`,
                  )
                  .prop('accessibilityState', { selected: model.pin === slice.index })
                  .style({
                    ...s.legendRow.view,
                    ...(slice.lit && s.legendRowActive.view),
                    ...(slice.dim && s.dim.view),
                  })
                  .children(
                    h.view.style({ ...s.swatch.view, backgroundColor: slice.color }),
                    h.text
                      .prop('numberOfLines', 1)
                      .style({ ...s.legendLabel.text, ...(slice.lit && s.legendLabelActive.text) })
                      .children(slice.label),
                    h.text
                      .style({ ...s.legendValue.text, ...tabular })
                      .children(StudioChartsOptions.formatCount(slice.value)),
                  ),
              ),
            ),
          ),
        h.view
          .key('ranges')
          .style(s.rangeGroup.view)
          .children(
            ranges.map((item) =>
              Pressable(h, {
                onPress: StudioChartsOptions.DonutMessage.Picked({ range: item.value }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .key(item.value)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', item.label)
                .prop('accessibilityState', { selected: item.value === model.range })
                .style({
                  ...s.rangeButton.view,
                  ...(item.value === model.range && s.rangeButtonActive.view),
                })
                .children(
                  h.text
                    .style({
                      ...s.rangeLabel.text,
                      ...(item.value === model.range && s.rangeLabelActive.text),
                    })
                    .children(item.label),
                ),
            ),
          ),
      );
  },
});

/**
 * Members by plan as a dot-matrix donut with a legend: a header with the total,
 * the ring, one legend row per plan and a range switch. Press a slice or a
 * legend row to light that plan and keep it lit.
 */
export function studioPlanDonut<M = never>(h: ThemedH<M>, options: StudioPlanDonutOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: StudioChartsOptions.donutProps(options),
    onEmit: {
      RangeChanged: ({ range }) => options.onRangeChange?.(range),
      SelectionChanged: ({ index }) => options.onSelectionChange?.(index),
    },
  });
}
