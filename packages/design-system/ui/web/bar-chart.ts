import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianScene from '@repo/design-system/ui/cartesian-scene';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import * as ChartFrame from '@repo/design-system/ui/web/internal/chart-frame';
import { chartFrameStyles as styles } from '@repo/design-system/ui/web/internal/chart-frame.stylex';
import * as ChartObserve from '@repo/design-system/ui/web/internal/chart-observe';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className;
const clear = CartesianState.CartesianMessage.Hover({ index: -1, x: 0, y: 0 });

const BarControl = Html.component(CartesianState.cartesianSpec).make({
  init: CartesianState.cartesianInit,
  update: CartesianState.cartesianUpdate(CartesianScene.locateBar),
  subscriptions: CartesianState.cartesianSubscriptions,
  parts: (p, model) => {
    const scene = CartesianScene.barScene(p.props, model);
    return {
      scene,
      summaryId: p.id('summary'),
      plot: p.part('div', (el) =>
        el
          .onMount(
            ChartObserve.observeChart({
              texts: [...p.props.rows.flatMap((r) => [r.tick, ...r.texts]), ...p.props.valueTicks],
            }),
          )
          .on('pointerleave', clear),
      ),
      svg: p.part('svg', (el) =>
        el
          .on(
            'focus',
            CartesianState.CartesianMessage.Hover(
              CartesianScene.stepBar(scene, p.props.rows.length, 0),
            ),
          )
          .on('blur', clear)
          .on('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              return CartesianState.CartesianMessage.Hover(
                CartesianScene.stepBar(scene, p.props.rows.length, -1),
              );
            }
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
              return CartesianState.CartesianMessage.Hover(
                CartesianScene.stepBar(scene, p.props.rows.length, 1),
              );
            }
            return e.key === 'Escape' ? clear : undefined;
          }),
      ),
      tip: p.part('div', (el) => el.onMount(ChartObserve.measureChartTip({}))),
    };
  },
});

/**
 * Bars of one or more series across categories, grouped or stacked, upright
 * or along the categories. The caller owns the data, the hover and the
 * chosen series; the chart draws its loading, error and empty states.
 */
export function barChart<M>(h: Html.H<M>, options: BarChartOptions<M>) {
  const frame = chartFrame(options);
  const props = CartesianState.barChartProps(options, ChartObserve.prefersReducedMotion());
  return ChartFrame.chartCard(h, options, frame, () =>
    BarControl(h, {
      key: options.key,
      props,
      onEmit: {
        HoverChanged: ({ index }) => options.onHoverChange?.(index < 0 ? null : index),
      },
      view: (parts) => {
        const s = parts.scene;
        const tip = ChartFrame.chartTooltip(
          h,
          options,
          props.series,
          s.focus,
          s.focus && CartesianScene.barTooltip(s, ChartFrame.tipEstimate(s.focus)),
          s,
        );
        return parts.plot(ChartFrame.plotBox(h, options.height)).children(
          parts
            .svg(
              h.svg.class(css(styles.svg)).attrs({
                viewBox: `0 0 ${s.width} ${s.height}`,
                role: 'application',
                'aria-label': options.title,
                'aria-describedby': parts.summaryId,
                tabindex: '0',
              }),
            )
            .children(
              s.grid.map((l, i) =>
                h.line.key(`grid-${i}`).attrs({
                  x1: String(l.x1),
                  y1: String(l.y1),
                  x2: String(l.x2),
                  y2: String(l.y2),
                  stroke: ChartFrame.roleColor('line'),
                }),
              ),
              s.cursor &&
                h.rect.attrs({
                  x: String(s.cursor.x),
                  y: String(s.cursor.y),
                  width: String(s.cursor.width),
                  height: String(s.cursor.height),
                  fill: ChartFrame.roleColor('hover'),
                }),
              s.bars.map((bar) =>
                h.path
                  .key(bar.key)
                  .class(css(styles.bar))
                  .attrs({
                    d: bar.d,
                    fill: ChartFrame.roleColor(CartesianState.dataRole(bar.token)),
                    'fill-opacity': s.hover >= 0 && s.hover !== bar.index ? '0.6' : undefined,
                    stroke: bar.selected
                      ? ChartFrame.roleColor(CartesianState.dataRole(bar.token, 'ink'))
                      : undefined,
                    'stroke-width': bar.selected ? '2' : undefined,
                    'stroke-dasharray': bar.selected ? '4' : undefined,
                  }),
              ),
              s.zero &&
                h.line.attrs({
                  x1: String(s.zero.x1),
                  y1: String(s.zero.y1),
                  x2: String(s.zero.x2),
                  y2: String(s.zero.y2),
                  stroke: ChartFrame.roleColor('line-strong'),
                }),
              s.texts.map((t, i) =>
                h.svgText
                  .key(`text-${i}`)
                  .attrs({
                    x: String(t.x),
                    y: String(t.y),
                    dy: `${t.dy}em`,
                    'text-anchor': t.anchor,
                    fill: ChartFrame.roleColor(t.tone),
                  })
                  .children(t.text),
              ),
            ),
          h.p
            .id(parts.summaryId)
            .class(css(a11y.hidden))
            .children(options.labels?.summary ?? CartesianState.chartSummary(props, 'Bar chart')),
          tip &&
            parts
              .tip(h.div.attr('role', 'tooltip').class(css(styles.tooltip)).style(tip.style))
              .children(...tip.children),
        );
      },
    }),
  );
}
