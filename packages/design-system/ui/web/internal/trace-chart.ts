import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as ChartFrame from '@repo/design-system/ui/web/internal/chart-frame';
import { chartFrameStyles as styles } from '@repo/design-system/ui/web/internal/chart-frame.stylex';
import * as ChartObserve from '@repo/design-system/ui/web/internal/chart-observe';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className;
const clear = CartesianState.CartesianMessage.Hover({ index: -1, x: 0, y: 0 });

const TraceControl = Html.component(CartesianState.cartesianSpec).make({
  init: CartesianState.cartesianInit,
  update: CartesianState.cartesianUpdate(CartesianTraces.locateTrace),
  subscriptions: CartesianState.cartesianSubscriptions,
  parts: (p, model) => {
    const scene = CartesianTraces.traceScene(p.props, model);
    const step = (direction: number) =>
      CartesianState.CartesianMessage.Hover(
        CartesianTraces.stepTrace(scene, p.props.rows.length, direction),
      );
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
          .on('focus', step(0))
          .on('blur', clear)
          .on('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              return step(e.key === 'ArrowLeft' ? -1 : 1);
            }
            return e.key === 'Escape' ? clear : undefined;
          }),
      ),
      tip: p.part('div', (el) => el.onMount(ChartObserve.measureChartTip({}))),
    };
  },
});

type Segment = { x1: number; y1: number; x2: number; y2: number };
const line = <M>(h: Html.H<M>, key: string, l: Segment, role: string) =>
  h.line.key(key).attrs({
    x1: String(l.x1),
    y1: String(l.y1),
    x2: String(l.x2),
    y2: String(l.y2),
    stroke: ChartFrame.roleColor(role),
  });

/** A line or an area chart's card around its plot, on the shared trace scene. */
export function traceChart<M>(
  h: Html.H<M>,
  options: CartesianChartOptions<M>,
  props: CartesianProps,
  kind: string,
) {
  const frame = chartFrame(options);
  return ChartFrame.chartCard(h, options, frame, () =>
    TraceControl(h, {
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
          s.focus && CartesianTraces.traceTooltip(s, ChartFrame.tipEstimate(s.focus)),
          s,
        );
        const gradientId = (key: string) => `${props.id}-${key}`;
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
              props.gradient &&
                h.defs.children(
                  s.paths
                    .filter((path) => path.fill)
                    .map((path) =>
                      h.linearGradient
                        .key(path.key)
                        .attrs({ id: gradientId(path.key), x1: '0', y1: '0', x2: '0', y2: '1' })
                        .children(
                          h.stop.attrs({
                            offset: '5%',
                            'stop-color': ChartFrame.roleColor(CartesianState.dataRole(path.token)),
                            'stop-opacity': '0.8',
                          }),
                          h.stop.attrs({
                            offset: '95%',
                            'stop-color': ChartFrame.roleColor(CartesianState.dataRole(path.token)),
                            'stop-opacity': '0.1',
                          }),
                        ),
                    ),
                ),
              s.grid.map((l, i) => line(h, `grid-${i}`, l, 'line')),
              s.cursor &&
                line(
                  h,
                  'cursor',
                  { x1: s.cursor.x, x2: s.cursor.x, y1: s.cursor.y1, y2: s.cursor.y2 },
                  'line-strong',
                ),
              s.paths.map((path) =>
                path.fill
                  ? h.path.key(path.key).attrs({
                      d: path.d,
                      fill: props.gradient
                        ? `url(#${gradientId(path.key)})`
                        : ChartFrame.roleColor(CartesianState.dataRole(path.token)),
                      'fill-opacity': String((props.gradient ? 1 : 0.4) * s.progress),
                      stroke: 'none',
                    })
                  : h.path.key(path.key).attrs({
                      d: path.d,
                      fill: 'none',
                      stroke: ChartFrame.roleColor(
                        CartesianState.dataRole(path.token, props.kind === 'line' ? 'fill' : 'ink'),
                      ),
                      'stroke-width': '2',
                      pathLength: '1',
                      'stroke-dasharray': s.progress < 1 ? `${s.progress} 1` : undefined,
                    }),
              ),
              s.dots.map((dot, i) =>
                h.path.key(`dot-${i}`).attrs({
                  d: dotPath(dot),
                  fill: ChartFrame.roleColor(CartesianState.dataRole(dot.token)),
                  stroke: dot.active ? ChartFrame.roleColor('bg') : 'none',
                  'stroke-width': '2',
                }),
              ),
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
            .children(options.labels?.summary ?? CartesianState.chartSummary(props, kind)),
          tip &&
            parts
              .tip(h.div.attr('role', 'tooltip').class(css(styles.tooltip)).style(tip.style))
              .children(...tip.children),
        );
      },
    }),
  );
}
