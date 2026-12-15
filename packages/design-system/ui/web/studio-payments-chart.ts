import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioPaymentsChartOptions } from '@repo/design-system/ui/studio-charts-options';
import * as StudioChartsScene from '@repo/design-system/ui/studio-charts-scene';
import type { PaymentsScene } from '@repo/design-system/ui/studio-charts-scene';
import { studioKit } from '@repo/design-system/ui/styles/studio-kit';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { studioKitWeb } from '@repo/design-system/ui/web/internal/studio-kit.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CreditCard } from 'lucide';

type H = Html.H<typeof StudioChartsOptions.PaymentsMessage.Type>;
const muted = 'var(--fg-muted)';
const clear = StudioChartsOptions.PaymentsMessage.Hovered({ method: -1, branch: -1 });

function plot(h: H, scene: PaymentsScene) {
  const { width, height, left, top } = scene;
  return h.svg
    .class(stylex.props(studioKitWeb.svg).className)
    .attrs({ viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' })
    .children(
      scene.ticks.map((tick, i) =>
        h.g.key(`tick-${i}`).children(
          h.line.attrs({
            x1: String(left),
            x2: String(width),
            y1: String(top + tick.y),
            y2: String(top + tick.y),
            stroke: i === 4 ? 'var(--line-strong)' : 'var(--line)',
            'stroke-dasharray': i === 4 ? undefined : '3 3',
          }),
          h.svgText
            .attrs({
              x: String(left - 5),
              y: String(top + tick.y + 3),
              fill: muted,
              'font-size': '10',
              'font-family': 'var(--font-mono)',
              'text-anchor': 'end',
            })
            .children(tick.label),
        ),
      ),
      h.g
        .attr('transform', `translate(${left},${top})`)
        .on('pointerleave', clear)
        .children(
          scene.segments.map((seg) =>
            h.g
              .key(seg.key)
              .class(stylex.props(studioKitWeb.mark, studioKitWeb.reveal).className)
              .attr('opacity', seg.dim ? '0.3' : '1')
              .children(
                seg.fillD && h.path.attrs({ d: seg.fillD, fill: seg.color, 'fill-opacity': '0.2' }),
                seg.dotsD &&
                  h.path.attrs({
                    d: seg.dotsD,
                    fill: 'none',
                    stroke: seg.color,
                    'stroke-width': '2.4',
                    'stroke-dasharray': '2.4 1.6',
                  }),
              ),
          ),
          scene.segments.map((seg) =>
            h.rect
              .key(`hit-${seg.key}`)
              .class(stylex.props(studioKitWeb.pick).className)
              .attrs({
                x: String(seg.x),
                y: String(seg.y),
                width: String(seg.w),
                height: String(Math.max(0, seg.h)),
                fill: 'transparent',
                'data-row': seg.key,
              })
              .on(
                'pointerenter',
                StudioChartsOptions.PaymentsMessage.Hovered({
                  method: seg.method,
                  branch: seg.branch,
                }),
              )
              .on(
                'click',
                StudioChartsOptions.PaymentsMessage.Pinned({
                  method: seg.method,
                  branch: seg.branch,
                }),
              ),
          ),
        ),
    );
}

const Control = Html.component(StudioChartsOptions.paymentsSpec).make({
  ...StudioChartsScene.paymentsState,
  view: (h, model) => {
    const { title, methods, ranges, className } = h.props;
    const range = StudioChartsOptions.rangeOf(ranges, model.range);
    if (!range) {
      return h.div.class(stylex.props(studioKit.stack).className, className);
    }
    const litMethod = model.hoverMethod >= 0 ? model.hoverMethod : model.pinMethod;
    const litBranch = model.hoverBranch >= 0 ? model.hoverBranch : model.pinBranch;
    const scene = StudioChartsScene.paymentsScene({ range, methods, litMethod, litBranch });
    const tip = scene.segments.find(
      (seg) => seg.method === model.hoverMethod && seg.branch === model.hoverBranch,
    );
    const up = range.change >= 0;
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
                  icon(h, { icon: CreditCard, size: 14, color: muted }),
                ),
              h.span.class(stylex.props(studioKit.caption).className).children(range.caption),
            ),
          h.div
            .class(stylex.props(studioKit.figures).className)
            .children(
              h.span
                .class(stylex.props(studioKit.total, studioKitWeb.tabular).className)
                .children(StudioChartsOptions.formatMoney(scene.total)),
              h.span
                .class(
                  stylex.props(
                    studioKit.delta,
                    studioKitWeb.tabular,
                    up ? studioKit.deltaUp : studioKit.deltaDown,
                  ).className,
                )
                .children(`${up ? '↑' : '↓'} ${Math.abs(range.change)}%`),
            ),
          h.span.class(stylex.props(studioKit.caption).className).children(range.context),
        ),
      h.div
        .key('chart')
        .class(stylex.props(studioKit.card).className)
        .children(
          h.div.class(stylex.props(studioKit.legendInline).className).children(
            methods.map((method, i) =>
              h.button
                .key(`method-${i}`)
                .attrs({ type: 'button', 'aria-pressed': model.pinMethod === i ? 'true' : 'false' })
                .class(
                  stylex.props(
                    studioKit.legendRow,
                    studioKitWeb.row,
                    litMethod >= 0 && litMethod !== i && studioKit.dim,
                  ).className,
                )
                .on(
                  'pointerenter',
                  StudioChartsOptions.PaymentsMessage.Hovered({ method: i, branch: -1 }),
                )
                .on('pointerleave', clear)
                .on('focus', StudioChartsOptions.PaymentsMessage.Hovered({ method: i, branch: -1 }))
                .on('blur', clear)
                .on('click', StudioChartsOptions.PaymentsMessage.Pinned({ method: i, branch: -1 }))
                .children(
                  h.span
                    .class(stylex.props(studioKit.swatch).className)
                    .style({ backgroundColor: method.color }),
                  h.span
                    .class(stylex.props(studioKit.legendLabel, studioKitWeb.nowrap).className)
                    .children(method.label),
                ),
            ),
          ),
          h.div
            .class(stylex.props(studioKit.plot).className)
            .style({ aspectRatio: `${scene.width} / ${scene.height}` })
            .attrs({
              role: 'img',
              'aria-label': `${title} by branch and method. Use the legend and branch buttons to inspect.`,
            })
            .children(
              plot(h, scene),
              tip &&
                h.div
                  .key('tooltip')
                  .class(
                    stylex.props(
                      studioKit.tooltip,
                      tip.x > scene.innerWidth / 2 ? studioKit.tooltipLeft : studioKit.tooltipRight,
                    ).className,
                  )
                  .children(
                    h.span
                      .class(stylex.props(studioKit.tooltipTitle).className)
                      .children(tip.title),
                    h.span
                      .class(stylex.props(studioKit.tooltipValue, studioKitWeb.tabular).className)
                      .children(StudioChartsOptions.formatMoney(tip.amount)),
                  ),
            ),
          h.div.class(stylex.props(studioKit.branchRow).className).children(
            range.branches.map((branch, i) =>
              h.button
                .key(`branch-${model.range}-${i}`)
                .attrs({ type: 'button', 'aria-pressed': model.pinBranch === i ? 'true' : 'false' })
                .class(stylex.props(studioKit.branch, studioKitWeb.row).className)
                .on(
                  'pointerenter',
                  StudioChartsOptions.PaymentsMessage.Hovered({ method: -1, branch: i }),
                )
                .on('pointerleave', clear)
                .on('focus', StudioChartsOptions.PaymentsMessage.Hovered({ method: -1, branch: i }))
                .on('blur', clear)
                .on('click', StudioChartsOptions.PaymentsMessage.Pinned({ method: -1, branch: i }))
                .children(
                  h.span
                    .class(
                      stylex.props(
                        studioKit.branchLabel,
                        litBranch === i && studioKit.branchLabelActive,
                      ).className,
                    )
                    .children(branch.label),
                ),
            ),
          ),
          h.table
            .class(stylex.props(studioKitWeb.srOnly).className)
            .children(
              h.caption.children(`${title} by branch and method`),
              h.tbody.children(
                range.branches.map((branch, i) =>
                  h.tr
                    .key(`row-${i}`)
                    .children(
                      h.th.children(branch.label),
                      ...methods.map((method, k) =>
                        h.td
                          .key(`cell-${k}`)
                          .children(
                            `${method.label}: ${StudioChartsOptions.formatMoney(branch.amounts[k] ?? 0)}`,
                          ),
                      ),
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
              onPress: StudioChartsOptions.PaymentsMessage.Picked({ range: item.value }),
            })
              .key(item.value)
              .attr('aria-pressed', item.value === model.range ? 'true' : 'false'),
          ),
        ),
    );
  },
});

/**
 * Payments by branch and method as stacked dot-matrix bars: a header with the
 * total and its change, a legend, the plot, branch names and a range switch.
 * Hover or press a segment to see its amount; press a legend button, a branch
 * name or a segment to keep it lit.
 *
 * ```ts
 * StudioPaymentsChart(h, { title: 'Payments', methods, ranges })
 * ```
 */
export function studioPaymentsChart<M = never>(
  h: Html.H<M>,
  options: StudioPaymentsChartOptions<M>,
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: StudioChartsOptions.paymentsProps(options),
    onEmit: {
      RangeChanged: ({ range }) => options.onRangeChange?.(range),
      SelectionChanged: ({ method, branch }) => options.onSelectionChange?.({ method, branch }),
    },
  });
}
