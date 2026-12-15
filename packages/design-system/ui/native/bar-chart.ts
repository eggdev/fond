import * as Native from '@effect/ui-native/Native';
import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianScene from '@repo/design-system/ui/cartesian-scene';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import * as ChartFrame from '@repo/design-system/ui/native/internal/chart-frame';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const BarControl = Native.component({
  ...CartesianState.cartesianSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: CartesianState.cartesianInit,
  update: CartesianState.cartesianUpdate(CartesianScene.locateBar),
  subscriptions: CartesianState.cartesianSubscriptions,
  parts: (p, model) => {
    const scene = CartesianScene.barScene(p.props, model);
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
              CartesianScene.stepBar(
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

/**
 * Bars of one or more series across categories, grouped or stacked, upright
 * or along the categories. The caller owns the data, the hover and the
 * chosen series; the chart draws its loading, error and empty states.
 */
export function barChart<M>(h: ThemedH<M>, options: BarChartOptions<M>) {
  const t = h.reads.theme;
  const frame = chartFrame(options);
  const props = CartesianState.barChartProps(options, t.reducedMotion ?? false);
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
        const focus =
          s.focus === undefined
            ? undefined
            : `${s.focus.heading}, ${props.series.map((x, j) => `${x.label} ${s.focus?.texts[j] ?? ''}`).join(', ')}`;
        return ChartFrame.plotBox(h, options.height).children(
          ChartSvg.chartSurface
            .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
            .prop('vbWidth', s.width)
            .prop('vbHeight', s.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              s.grid.map((l, i) =>
                ChartSvg.chartPath
                  .key(`grid-${i}`)
                  .prop('d', `M ${l.x1},${l.y1} L ${l.x2},${l.y2}`)
                  .prop('stroke', t.line)
                  .prop('strokeWidth', 1),
              ),
              s.cursor &&
                ChartSvg.chartPath
                  .prop(
                    'd',
                    `M ${s.cursor.x},${s.cursor.y} h ${s.cursor.width} v ${s.cursor.height} h ${-s.cursor.width} Z`,
                  )
                  .prop('fill', t.hover),
              s.bars.map((bar) => {
                const shape = ChartSvg.chartPath
                  .key(bar.key)
                  .prop('d', bar.d)
                  .prop('fill', ChartFrame.themeRole(t, CartesianState.dataRole(bar.token)))
                  .prop('fillOpacity', s.hover >= 0 && s.hover !== bar.index ? 0.6 : 1);
                return bar.selected
                  ? shape
                      .prop(
                        'stroke',
                        ChartFrame.themeRole(t, CartesianState.dataRole(bar.token, 'ink')),
                      )
                      .prop('strokeWidth', 2)
                      .prop('strokeDasharray', [4, 4])
                  : shape;
              }),
              s.zero &&
                ChartSvg.chartPath
                  .prop('d', `M ${s.zero.x1},${s.zero.y1} L ${s.zero.x2},${s.zero.y2}`)
                  .prop('stroke', t.lineStrong)
                  .prop('strokeWidth', 1),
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
              options.labels?.summary ?? CartesianState.chartSummary(props, 'Bar chart'),
            )
            .prop('accessibilityValue', { text: focus ?? '' })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }]),
          ChartFrame.chartTable(h, frame, options.title),
          tip && parts.tip(ChartFrame.tipBox(h, tip.style)).children(...tip.children),
        );
      },
    }),
  );
}
