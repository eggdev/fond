import * as Native from '@effect/ui-native/Native';
import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import * as ChartFrame from '@repo/design-system/ui/native/internal/chart-frame';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const TraceControl = Native.component({
  ...CartesianState.cartesianSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: CartesianState.cartesianInit,
  update: CartesianState.cartesianUpdate(CartesianTraces.locateTrace),
  subscriptions: CartesianState.cartesianSubscriptions,
  parts: (p, model) => {
    const scene = CartesianTraces.traceScene(p.props, model);
    return {
      scene,
      surface: p.part('view', (view) =>
        view
          .on('layout', (e) =>
            CartesianState.CartesianMessage.Resize({
              width: e.layout.width,
              height: e.layout.height,
            }),
          )
          .on('pointerDown', ({ offsetX, offsetY }) =>
            CartesianState.CartesianMessage.Pointer({ x: offsetX, y: offsetY }),
          )
          .on('pointerMove', ({ offsetX, offsetY }) =>
            CartesianState.CartesianMessage.Pointer({ x: offsetX, y: offsetY }),
          )
          .on('pointerLeave', CartesianState.CartesianMessage.Hover({ index: -1, x: 0, y: 0 }))
          .on('accessibilityAction', ({ actionName }) =>
            CartesianState.CartesianMessage.Hover(
              CartesianTraces.stepTrace(
                scene,
                p.props.rows.length,
                actionName === 'decrement' ? -1 : 1,
              ),
            ),
          ),
      ),
      tip: p.part('view', (view) =>
        view.on('layout', (e) =>
          CartesianState.CartesianMessage.TipSize({
            width: e.layout.width,
            height: e.layout.height,
          }),
        ),
      ),
    };
  },
});

/** A line or an area chart's card around its plot, on the shared trace scene. */
export function traceChart<M>(
  h: ThemedH<M>,
  options: CartesianChartOptions<M>,
  props: CartesianProps,
  kind: string,
) {
  const t = h.reads.theme;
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
        const focus =
          s.focus === undefined
            ? ''
            : `${s.focus.heading}, ${props.series.map((x, j) => `${x.label} ${s.focus?.texts[j] ?? ''}`).join(', ')}`;
        const gradientId = (key: string) => `${props.id}-${key}`;
        return ChartFrame.plotBox(h, options.height).children(
          ChartSvg.chartSurface
            .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
            .prop('vbWidth', s.width)
            .prop('vbHeight', s.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              props.gradient &&
                ChartSvg.chartDefs.children(
                  s.paths
                    .filter((path) => path.fill)
                    .map((path) => {
                      const color = ChartFrame.themeRole(t, CartesianState.dataRole(path.token));
                      return ChartSvg.chartGradient(gradientId(path.key), false, [
                        [0.05, color, 0.8],
                        [0.95, color, 0.1],
                      ]);
                    }),
                ),
              s.grid.map((l, i) =>
                ChartSvg.chartPath
                  .key(`grid-${i}`)
                  .prop('d', `M ${l.x1},${l.y1} L ${l.x2},${l.y2}`)
                  .prop('stroke', t.line)
                  .prop('strokeWidth', 1),
              ),
              s.cursor &&
                ChartSvg.chartPath
                  .prop('d', `M ${s.cursor.x},${s.cursor.y1} L ${s.cursor.x},${s.cursor.y2}`)
                  .prop('stroke', t.lineStrong)
                  .prop('strokeWidth', 1),
              s.paths.map((path) => {
                const color = ChartFrame.themeRole(t, CartesianState.dataRole(path.token));
                if (path.fill) {
                  return ChartSvg.chartPath
                    .key(path.key)
                    .prop('d', path.d)
                    .prop('fill', props.gradient ? `url(#${gradientId(path.key)})` : color)
                    .prop('fillOpacity', (props.gradient ? 1 : 0.4) * s.progress);
                }
                const edge = ChartSvg.chartPath
                  .key(path.key)
                  .prop('d', path.d)
                  .prop('fill', 'none')
                  .prop(
                    'stroke',
                    props.kind === 'line'
                      ? color
                      : ChartFrame.themeRole(t, CartesianState.dataRole(path.token, 'ink')),
                  )
                  .prop('strokeWidth', 2);
                return s.progress < 1 ? edge.prop('strokeOpacity', s.progress) : edge;
              }),
              s.dots.map((dot, i) =>
                ChartSvg.chartPath
                  .key(`dot-${i}`)
                  .prop('d', dotPath(dot))
                  .prop('fill', ChartFrame.themeRole(t, CartesianState.dataRole(dot.token)))
                  .prop('stroke', dot.active ? t.bg : 'none')
                  .prop('strokeWidth', 2),
              ),
              s.texts.map((l, i) =>
                ChartSvg.chartText(
                  l.x,
                  l.y + l.dy * 12,
                  l.text,
                  ChartFrame.themeRole(t, l.tone),
                  l.anchor,
                ).key(`text-${i}`),
              ),
            ),
          parts
            .surface(h.view.style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }))
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', options.title)
            .prop(
              'accessibilityHint',
              options.labels?.summary ?? CartesianState.chartSummary(props, kind),
            )
            .prop('accessibilityValue', { text: focus })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }]),
          ChartFrame.chartTable(h, frame, options.title),
          tip && parts.tip(ChartFrame.tipBox(h, tip.style)).children(...tip.children),
        );
      },
    }),
  );
}
