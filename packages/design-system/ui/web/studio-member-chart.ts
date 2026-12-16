import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioMemberChartOptions } from '@repo/design-system/ui/studio-charts-options';
import * as StudioChartsScene from '@repo/design-system/ui/studio-charts-scene';
import type { MemberScene } from '@repo/design-system/ui/studio-charts-scene';
import { studioKit } from '@repo/design-system/ui/styles/studio-kit';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { studioKitWeb } from '@repo/design-system/ui/web/internal/studio-kit.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Users } from 'lucide';

type H = Html.H<typeof StudioChartsOptions.MemberMessage.Type>;
const muted = 'var(--fg-muted)';

function plot(h: H, scene: MemberScene) {
  const { width, height, left, innerHeight } = scene;
  const label = (x: number, y: number, text: string, anchor: string) =>
    h.svgText
      .attrs({
        x: String(x),
        y: String(y),
        fill: muted,
        'font-size': '10',
        'font-family': 'var(--font-mono)',
        'text-anchor': anchor,
      })
      .children(text);
  return h.svg
    .class(stylex.props(studioKitWeb.svg).className)
    .attrs({ viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' })
    .children(
      scene.grid.map((y) =>
        h.line.key(`grid-${y}`).attrs({
          x1: String(left),
          x2: String(width),
          y1: String(y),
          y2: String(y),
          stroke: 'var(--line)',
          'stroke-dasharray': '3 3',
        }),
      ),
      h.line.attrs({
        x1: String(left),
        x2: String(width),
        y1: String(innerHeight),
        y2: String(innerHeight),
        stroke: 'var(--line-strong)',
        'stroke-opacity': '0.5',
      }),
      scene.ticks.map((tick) =>
        label(left - 5, tick.y + 3, tick.label, 'end').key(`tick-${tick.label}`),
      ),
      scene.xLabels.map((item, i) =>
        label(left + item.x, height - 4, item.label, item.anchor).key(`x-${i}`),
      ),
      h.g
        .attr('transform', `translate(${left},0)`)
        .on('pointerleave', StudioChartsOptions.MemberMessage.Hovered({ index: -1 }))
        .children(
          h.g.class(stylex.props(studioKitWeb.reveal).className).children(
            scene.dots.map((tier, i) =>
              h.path.key(`tier-${i}`).attrs({
                d: tier.d,
                fill: 'none',
                stroke: StudioChartsOptions.paletteColor(0),
                'stroke-width': '2',
                'stroke-dasharray': '2 1',
                'stroke-opacity': String(tier.opacity),
              }),
            ),
          ),
          scene.hover &&
            h.g.key('hover').children(
              h.line.attrs({
                x1: String(scene.hover.x),
                x2: String(scene.hover.x),
                y1: '0',
                y2: String(innerHeight),
                stroke: StudioChartsOptions.paletteColor(0),
                'stroke-opacity': '0.4',
              }),
              h.circle.attrs({
                cx: String(scene.hover.x),
                cy: String(scene.hover.y),
                r: '4.5',
                fill: StudioChartsOptions.paletteColor(0),
                stroke: 'var(--surface)',
                'stroke-width': '2',
              }),
            ),
          scene.columns.map((column) =>
            h.rect
              .key(`hit-${column.index}`)
              .class(stylex.props(studioKitWeb.hit).className)
              .attrs({
                x: String(column.x),
                y: '0',
                width: String(column.width),
                height: String(innerHeight),
                fill: 'transparent',
                'data-row': String(column.index),
              })
              .on(
                'pointerenter',
                StudioChartsOptions.MemberMessage.Hovered({ index: column.index }),
              )
              .on(
                'pointerdown',
                StudioChartsOptions.MemberMessage.Hovered({ index: column.index }),
              ),
          ),
        ),
    );
}

const Control = Html.component(StudioChartsOptions.memberSpec).make({
  ...StudioChartsScene.memberState,
  view: (h, model) => {
    const { daily, endDate, ranges, title, className } = h.props;
    const scene = StudioChartsScene.memberScene({
      daily,
      endDate,
      days: model.days,
      hover: model.hover,
    });
    const { hover } = scene;
    const summary = hover ? `${hover.date}: ${hover.value} new members` : '';
    const delta = scene.change >= 0 ? studioKit.deltaUp : studioKit.deltaDown;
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
                  icon(h, { icon: Users, size: 14, color: muted }),
                  h.span.class(stylex.props(studioKit.title).className).children(title),
                ),
              h.span.class(stylex.props(studioKit.caption).className).children(scene.range),
            ),
          h.div
            .class(stylex.props(studioKit.figures).className)
            .children(
              h.span
                .class(stylex.props(studioKit.total, studioKitWeb.tabular).className)
                .children(`+${StudioChartsOptions.formatCount(scene.big)}`),
              h.span
                .class(
                  stylex.props(
                    studioKit.delta,
                    studioKitWeb.tabular,
                    hover ? studioKit.deltaMuted : delta,
                  ).className,
                )
                .children(scene.trailing),
            ),
        ),
      h.div
        .key('chart')
        .class(stylex.props(studioKit.card).className)
        .children(
          h.div
            .class(stylex.props(studioKit.plot, studioKitWeb.plot).className)
            .style({ aspectRatio: `${scene.width} / ${scene.height}` })
            .attrs({
              role: 'application',
              tabindex: '0',
              'aria-roledescription': 'dot-matrix area chart',
              'aria-label': `${title} by day. Use the left and right arrow keys to inspect a day.`,
            })
            .on('blur', StudioChartsOptions.MemberMessage.Hovered({ index: -1 }))
            .on(
              'keydown',
              ({ key }) => {
                if (key === 'ArrowLeft' || key === 'ArrowRight') {
                  return StudioChartsOptions.MemberMessage.Stepped({
                    delta: key === 'ArrowLeft' ? -1 : 1,
                  });
                }
                if (key === 'Home' || key === 'End') {
                  return StudioChartsOptions.MemberMessage.Hovered({
                    index: key === 'Home' ? 0 : scene.count - 1,
                  });
                }
                return key === 'Escape'
                  ? StudioChartsOptions.MemberMessage.Hovered({ index: -1 })
                  : undefined;
              },
              { preventDefault: true },
            )
            .children(
              plot(h, scene),
              hover &&
                h.div
                  .key('tooltip')
                  .class(
                    stylex.props(
                      studioKit.tooltip,
                      hover.x > scene.innerWidth * 0.55
                        ? studioKit.tooltipLeft
                        : studioKit.tooltipRight,
                    ).className,
                  )
                  .children(
                    h.span
                      .class(stylex.props(studioKit.tooltipTitle).className)
                      .children(hover.date),
                    h.span
                      .class(stylex.props(studioKit.tooltipValue, studioKitWeb.tabular).className)
                      .children(`+${hover.value} joined`),
                  ),
            ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(studioKitWeb.srOnly).className)
            .children(summary),
          h.table
            .class(stylex.props(studioKitWeb.srOnly).className)
            .children(
              h.caption.children(`${title} by day`),
              h.tbody.children(
                scene.rows.map((row, i) =>
                  h.tr
                    .key(`row-${i}`)
                    .children(h.th.children(row.date), h.td.children(String(row.value))),
                ),
              ),
            ),
        ),
      h.div
        .key('ranges')
        .attrs({ role: 'group', 'aria-label': 'Date range' })
        .class(stylex.props(studioKit.rangeGroup).className)
        .children(
          ranges.map((days) =>
            button(h, {
              label: `${days}D`,
              size: 'sm',
              variant: days === model.days ? 'secondary' : 'ghost',
              onPress: StudioChartsOptions.MemberMessage.Picked({ days }),
            })
              .key(String(days))
              .attr('aria-pressed', days === model.days ? 'true' : 'false'),
          ),
        ),
    );
  },
});

/**
 * New members per day as a dot-matrix area chart: a header with the period
 * total and its change, the plot, and a range switch. Hover, press or use the
 * arrow keys on the plot to inspect a day.
 *
 * ```ts
 * StudioMemberChart(h, { daily: counts, endDate: '2025-07-14' })
 * ```
 */
export function studioMemberChart<M = never>(h: Html.H<M>, options: StudioMemberChartOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: StudioChartsOptions.memberProps(options),
    onEmit: { RangeChanged: ({ days }) => options.onRangeChange?.(days) },
  });
}
