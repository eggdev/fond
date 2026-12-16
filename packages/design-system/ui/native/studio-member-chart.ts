import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { studioKit } from '@repo/design-system/ui/native/styles/studio-kit';
import * as NativeTheme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as OrbsState from '@repo/design-system/ui/orbs-state';
import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioMemberChartOptions } from '@repo/design-system/ui/studio-charts-options';
import * as StudioChartsScene from '@repo/design-system/ui/studio-charts-scene';
import type { MemberScene } from '@repo/design-system/ui/studio-charts-scene';
import { Users } from 'lucide';

const tabular = { fontVariant: ['tabular-nums'] } as const;
type Theme = ThemedH<never>['reads']['theme'];

function surface(scene: MemberScene, t: Theme) {
  const mark = StudioChartsOptions.paletteColor(0);
  return ChartSvg.chartSurface
    .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
    .prop('minX', -scene.left)
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%')
    .children(
      ChartSvg.chartPath
        .key('grid')
        .prop('d', scene.grid.map((y) => `M0 ${y}H${scene.innerWidth}`).join(''))
        .prop('fill', 'none')
        .prop('stroke', t.line)
        .prop('strokeWidth', 1)
        .prop('strokeDasharray', [3, 3]),
      ChartSvg.chartPath
        .key('axis')
        .prop('d', `M0 ${scene.innerHeight}H${scene.innerWidth}`)
        .prop('fill', 'none')
        .prop('stroke', t.lineStrong)
        .prop('strokeOpacity', 0.5)
        .prop('strokeWidth', 1),
      scene.ticks.map((tick) =>
        ChartSvg.chartText(-5, tick.y + 3, tick.label, t.fgMuted, 'end', 10).key(
          `tick-${tick.label}`,
        ),
      ),
      scene.xLabels.map((item, i) =>
        ChartSvg.chartText(item.x, scene.height - 4, item.label, t.fgMuted, item.anchor, 10).key(
          `x-${i}`,
        ),
      ),
      scene.dots.map((tier, i) =>
        ChartSvg.chartPath
          .key(`tier-${i}`)
          .prop('d', tier.d)
          .prop('fill', 'none')
          .prop('stroke', mark)
          .prop('strokeOpacity', tier.opacity)
          .prop('strokeWidth', 2)
          .prop('strokeDasharray', [2, 1]),
      ),
      scene.hover && [
        ChartSvg.chartPath
          .key('guide')
          .prop('d', `M${scene.hover.x} 0V${scene.innerHeight}`)
          .prop('fill', 'none')
          .prop('stroke', mark)
          .prop('strokeOpacity', 0.4)
          .prop('strokeWidth', 1),
        ChartSvg.chartPath
          .key('dot')
          .prop('d', OrbsState.orbCirclePath(scene.hover.x, scene.hover.y, 4.5))
          .prop('fill', mark)
          .prop('stroke', t.surface)
          .prop('strokeWidth', 2),
      ],
    );
}

const Control = Native.component({
  ...StudioChartsOptions.memberSpec,
  reads: NativeTheme.nativeThemeReads,
}).make({
  init: StudioChartsScene.memberState.init,
  update: {
    ...StudioChartsScene.memberState.update,
    Touched: ($, m) => $.run(ChartTouch.locateChartTouch.make({ x: m.x, y: m.y })),
  },
  view: (h, model) => {
    const { daily, endDate, ranges, title, className } = h.props;
    const t = h.reads.theme;
    const s = studioKit(t);
    const scene = StudioChartsScene.memberScene({
      daily,
      endDate,
      days: model.days,
      hover: model.hover,
    });
    const { hover } = scene;
    const delta = scene.change >= 0 ? s.deltaUp.text : s.deltaDown.text;
    const x = (offset: number) => (offset / Math.max(1, model.width)) * scene.width - scene.left;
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
                    icon(h, { icon: Users, size: 14, color: t.fgMuted }),
                    h.text.style(s.title.text).children(title),
                  ),
                h.text.style(s.caption.text).children(scene.range),
              ),
            h.view
              .style(s.figures.view)
              .children(
                h.text
                  .style({ ...s.total.text, ...tabular })
                  .children(`+${StudioChartsOptions.formatCount(scene.big)}`),
                h.text
                  .style({ ...s.delta.text, ...tabular, ...(hover ? s.deltaMuted.text : delta) })
                  .children(scene.trailing),
              ),
          ),
        h.view
          .key('chart')
          .style(s.card.view)
          .children(
            h.view
              .style({ ...s.plot.view, aspectRatio: scene.width / scene.height })
              .on('layout', ({ layout }) =>
                StudioChartsOptions.MemberMessage.Resized({
                  width: layout.width,
                  height: layout.height,
                }),
              )
              .children(
                surface(scene, t),
                hover &&
                  h.view
                    .key('tooltip')
                    .style({
                      ...s.tooltip.view,
                      ...(hover.x > scene.innerWidth * 0.55
                        ? s.tooltipLeft.view
                        : s.tooltipRight.view),
                    })
                    .children(
                      h.text.style(s.tooltipTitle.text).children(hover.date),
                      h.text
                        .style({ ...s.tooltipValue.text, ...tabular })
                        .children(`+${hover.value} joined`),
                    ),
                h.view
                  .key('touch')
                  .ref(ChartTouch.chartTouchSurface)
                  .style(s.fill.view)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'adjustable')
                  .prop('accessibilityLabel', title)
                  .prop('accessibilityValue', {
                    text: hover ? `${hover.date}: ${hover.value} new members` : scene.range,
                  })
                  .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
                  .on('press', ({ x: px, y }) =>
                    StudioChartsOptions.MemberMessage.Touched({ x: px, y }),
                  )
                  .on('accessibilityAction', ({ actionName }) =>
                    StudioChartsOptions.MemberMessage.Stepped({
                      delta: actionName === 'decrement' ? -1 : 1,
                    }),
                  )
                  .on('pointerMove', ({ offsetX }) =>
                    StudioChartsOptions.MemberMessage.Hovered({
                      index: StudioChartsScene.memberIndexAt(scene.count, x(offsetX)),
                    }),
                  )
                  .on('pointerLeave', StudioChartsOptions.MemberMessage.Hovered({ index: -1 })),
              ),
          ),
        h.view
          .key('ranges')
          .style(s.rangeGroup.view)
          .children(
            ranges.map((days) =>
              Pressable(h, {
                onPress: StudioChartsOptions.MemberMessage.Picked({ days }),
                props: { pressedStyle: { opacity: 0.8 } },
              })
                .key(String(days))
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${days}D`)
                .prop('accessibilityState', { selected: days === model.days })
                .style({
                  ...s.rangeButton.view,
                  ...(days === model.days && s.rangeButtonActive.view),
                })
                .children(
                  h.text
                    .style({
                      ...s.rangeLabel.text,
                      ...(days === model.days && s.rangeLabelActive.text),
                    })
                    .children(`${days}D`),
                ),
            ),
          ),
      );
  },
});

/**
 * New members per day as a dot-matrix area chart: a header with the period
 * total and its change, the plot, and a range switch. Press or drag across the
 * plot, or use the adjustable actions, to inspect a day.
 */
export function studioMemberChart<M = never>(h: ThemedH<M>, options: StudioMemberChartOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: StudioChartsOptions.memberProps(options),
    onEmit: { RangeChanged: ({ days }) => options.onRangeChange?.(days) },
  });
}
