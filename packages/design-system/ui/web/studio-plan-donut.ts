import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioPlanDonutOptions } from '@repo/design-system/ui/studio-charts-options';
import * as StudioChartsScene from '@repo/design-system/ui/studio-charts-scene';
import type { DonutScene } from '@repo/design-system/ui/studio-charts-scene';
import { studioKit } from '@repo/design-system/ui/styles/studio-kit';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { studioKitWeb } from '@repo/design-system/ui/web/internal/studio-kit.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Users } from 'lucide';

type H = Html.H<typeof StudioChartsOptions.DonutMessage.Type>;
const muted = 'var(--fg-muted)';
const clear = StudioChartsOptions.DonutMessage.Hovered({ index: -1 });

function ring(h: H, scene: DonutScene) {
  return h.svg
    .class(stylex.props(studioKitWeb.svg).className)
    .attrs({
      viewBox: `0 0 ${StudioChartsScene.DONUT_SIZE} ${StudioChartsScene.DONUT_SIZE}`,
      'aria-hidden': 'true',
    })
    .children(
      h.g.on('pointerleave', clear).children(
        scene.slices.map((slice) =>
          h.g
            .key(`slice-${slice.index}`)
            .class(stylex.props(studioKitWeb.reveal).className)
            .children(
              slice.rings.map((item) =>
                h.path
                  .key(item.key)
                  .class(stylex.props(studioKitWeb.mark).className)
                  .attrs({
                    d: item.d,
                    fill: 'none',
                    stroke: slice.color,
                    'stroke-width': String(slice.lit ? scene.dot + 0.8 : scene.dot),
                    'stroke-dasharray': `${scene.dot} ${scene.gapDash}`,
                    'stroke-opacity': String(item.opacity),
                  }),
              ),
              slice.sector &&
                h.path
                  .class(stylex.props(studioKitWeb.pick).className)
                  .attrs({
                    d: slice.sector,
                    fill: 'transparent',
                    'data-row': String(slice.index),
                  })
                  .on(
                    'pointerenter',
                    StudioChartsOptions.DonutMessage.Hovered({ index: slice.index }),
                  )
                  .on('click', StudioChartsOptions.DonutMessage.Pinned({ index: slice.index })),
            ),
        ),
      ),
    );
}

const Control = Html.component(StudioChartsOptions.donutSpec).make({
  ...StudioChartsScene.donutState,
  view: (h, model) => {
    const { title, totalLabel, ranges, className } = h.props;
    const range = StudioChartsOptions.rangeOf(ranges, model.range);
    if (!range) {
      return h.div.class(stylex.props(studioKit.stack).className, className);
    }
    const lit = model.hover >= 0 ? model.hover : model.pin;
    const scene = StudioChartsScene.donutScene({ range, lit });
    return h.div.class(stylex.props(studioKit.stack).className, className).children(
      h.div
        .key('head')
        .class(stylex.props(studioKit.card).className)
        .children(
          h.div
            .class(stylex.props(studioKit.titleRow).className)
            .children(
              h.div
                .class(stylex.props(studioKit.titleLeft).className)
                .children(
                  h.span.class(stylex.props(studioKit.title).className).children(title),
                  icon(h, { icon: Users, size: 14, color: muted }),
                ),
              h.span.class(stylex.props(studioKit.caption).className).children(range.caption),
            ),
          h.div
            .class(stylex.props(studioKit.figures).className)
            .children(
              h.span
                .class(stylex.props(studioKit.total, studioKitWeb.tabular).className)
                .children(StudioChartsOptions.formatCount(scene.total)),
              h.span.class(stylex.props(studioKit.caption).className).children(totalLabel),
            ),
        ),
      h.div
        .key('body')
        .class(
          stylex.props(studioKit.card, studioKit.donutBody, studioKitWeb.donutBodyStack).className,
        )
        .children(
          h.div
            .class(stylex.props(studioKit.donutRing, studioKitWeb.donutRingStack).className)
            .attrs({ role: 'img', 'aria-label': `${title}. Use the legend to highlight a plan.` })
            .children(ring(h, scene)),
          h.div.class(stylex.props(studioKit.legend).className).children(
            scene.slices.map((slice) =>
              h.button
                .key(`${model.range}-${slice.index}`)
                .attrs({
                  type: 'button',
                  'aria-pressed': model.pin === slice.index ? 'true' : 'false',
                })
                .class(
                  stylex.props(
                    studioKit.legendRow,
                    studioKitWeb.row,
                    slice.lit && studioKit.legendRowActive,
                    slice.dim && studioKit.dim,
                  ).className,
                )
                .on(
                  'pointerenter',
                  StudioChartsOptions.DonutMessage.Hovered({ index: slice.index }),
                )
                .on('pointerleave', clear)
                .on('focus', StudioChartsOptions.DonutMessage.Hovered({ index: slice.index }))
                .on('blur', clear)
                .on('click', StudioChartsOptions.DonutMessage.Pinned({ index: slice.index }))
                .children(
                  h.span
                    .class(stylex.props(studioKit.swatch).className)
                    .style({ backgroundColor: slice.color }),
                  h.span
                    .class(
                      stylex.props(
                        studioKit.legendLabel,
                        studioKitWeb.name,
                        slice.lit && studioKit.legendLabelActive,
                      ).className,
                    )
                    .children(slice.label),
                  h.span
                    .class(stylex.props(studioKit.legendValue, studioKitWeb.tabular).className)
                    .children(StudioChartsOptions.formatCount(slice.value)),
                ),
            ),
          ),
          h.table
            .class(stylex.props(studioKitWeb.srOnly).className)
            .children(
              h.caption.children(title),
              h.tbody.children(
                scene.slices.map((slice) =>
                  h.tr
                    .key(`row-${slice.index}`)
                    .children(
                      h.th.children(slice.label),
                      h.td.children(`${slice.value} (${slice.share}%)`),
                    ),
                ),
              ),
            ),
        ),
      h.div
        .key('ranges')
        .attrs({ role: 'group', 'aria-label': 'Time period' })
        .class(stylex.props(studioKit.rangeGroup).className)
        .children(
          ranges.map((item) =>
            button(h, {
              label: item.label,
              size: 'sm',
              variant: item.value === model.range ? 'secondary' : 'ghost',
              onPress: StudioChartsOptions.DonutMessage.Picked({ range: item.value }),
            })
              .key(item.value)
              .attr('aria-pressed', item.value === model.range ? 'true' : 'false'),
          ),
        ),
    );
  },
});

/**
 * Members by plan as a dot-matrix donut with a legend: a header with the total,
 * the ring, one legend row per plan and a range switch. Hover or press a slice
 * or a legend row to light that plan and dim the rest; press to keep it lit.
 *
 * ```ts
 * StudioPlanDonut(h, { title: 'Members by plan', totalLabel: 'total members', ranges })
 * ```
 */
export function studioPlanDonut<M = never>(h: Html.H<M>, options: StudioPlanDonutOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: StudioChartsOptions.donutProps(options),
    onEmit: {
      RangeChanged: ({ range }) => options.onRangeChange?.(range),
      SelectionChanged: ({ index }) => options.onSelectionChange?.(index),
    },
  });
}
