import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMetricsDashboardData from '@repo/design-system/ui/block-metrics-dashboard-data';
import { metricsDashboardLabels } from '@repo/design-system/ui/block-metrics-dashboard-options';
import type { BlockMetricsDashboardOptions } from '@repo/design-system/ui/block-metrics-dashboard-options';
import type { DashboardView } from '@repo/design-system/ui/block-metrics-dashboard-state';
import * as BlockMetricsDashboardState from '@repo/design-system/ui/block-metrics-dashboard-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as BlockMetricsDashboardSvg from '@repo/design-system/ui/native/internal/block-metrics-dashboard-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

const Control = Native.component({
  ...BlockMetricsDashboardState.blockMetricsDashboardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockMetricsDashboardState.blockMetricsDashboardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const view = BlockMetricsDashboardState.blockMetricsDashboardView(p, model);
    const labels = view?.labels ?? BlockAnalytics.withLabels(metricsDashboardLabels, p.labels);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const splitSection = (v: DashboardView, split: (typeof p.splits)[number]) =>
      h.view
        .key(split.id)
        .prop('accessibilityLabel', split.title)
        .style({ gap: 8 })
        .children(
          h.text.style({ ...bodyText, fontWeight: '600' }).children(split.title),
          ...split.items.map((item) =>
            h.view
              .key(item.name)
              .style({
                height: 36,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 8,
              })
              .children(
                h.text.style(bodyText).children(item.name),
                h.text
                  .prop(
                    'accessibilityLabel',
                    `${item.name}, ${split.countLabel}: ${v.int(item.value)}`,
                  )
                  .style({ ...mutedText, fontVariant: ['tabular-nums'] })
                  .children(v.int(item.value)),
              ),
          ),
        );

    const body = (v: DashboardView) => {
      const { metric, w, domainLow, domainHigh, ticks, money, chartAt, activeText } = v;
      const indexAtX = (x: number) =>
        BlockMetricsDashboardData.clamp(
          Math.round((x / Math.max(1, model.chartWidth)) * Math.max(1, w.current.length - 1)),
          0,
          w.current.length - 1,
        );

      const firstDate = w.dates[0];
      const midDate = w.dates[Math.floor((w.dates.length - 1) / 2)];
      const lastDate = w.dates.at(-1);

      return h.view.key('ready').children(
        h.view.style({ borderBottomWidth: 1, borderColor: theme.line }).children(
          v.tiles.map(({ m, win }, i) => {
            const on = m.id === metric.id;
            const delta = BlockMetricsDashboardState.deltaOf(win, labels, v.pct);
            const { up } = delta;
            const isGood = m.good === (up ? 'up' : 'down');
            let deltaColor = isGood ? theme.successFg : theme.errorFg;
            if (delta.neutral) {
              deltaColor = theme.fgMuted;
            }
            return Pressable(h, {
              onPress: BlockMetricsDashboardState.BlockMetricsDashboardMessage.PickedMetric({
                id: m.id,
              }),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(m.id)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop(
                'accessibilityLabel',
                `${m.label}: ${v.totalOf(m, win.total)}${m.unit === '' ? '' : ` ${m.unit}`}`,
              )
              .prop('accessibilityState', { selected: on })
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 20,
                paddingVertical: 14,
                backgroundColor: on ? theme.panelTint : 'transparent',
                borderLeftWidth: on ? 2 : 0,
                borderLeftColor: theme.accent,
                borderBottomWidth: i < v.tiles.length - 1 ? 1 : 0,
                borderBottomColor: theme.line,
              })
              .children(
                h.view.style({ gap: 2 }).children(
                  h.text.style(mutedText).children(m.label),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 22,
                      lineHeight: 28,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(
                      rollingNumber(h, {
                        key: `${m.id}-value`,
                        text: v.totalOf(m, win.total),
                      }),
                      m.unit === '' ? '' : ` ${m.unit}`,
                    ),
                  h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
                    !delta.neutral &&
                      icon(h, {
                        icon: up ? ArrowUp : ArrowDown,
                        size: 12,
                        color: deltaColor,
                      }),
                    h.text
                      .style({
                        ...smallMuted,
                        fontWeight: '500',
                        color: deltaColor,
                        fontVariant: ['tabular-nums'],
                      })
                      .children(delta.text),
                  ),
                ),
                BlockMetricsDashboardSvg.dashboardSparklineSvg(
                  win.current,
                  on ? theme.data1Ink : theme.fgMuted,
                ),
              );
          }),
        ),
        h.view
          .style({ padding: 20, gap: 12, borderBottomWidth: 1, borderColor: theme.line })
          .children(
            h.text.style({ ...bodyText, fontWeight: '600' }).children(v.byDay),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              })
              .children(
                h.text.style(mutedText).children(v.compareText),
                switchControl(h, {
                  key: 'metrics-dashboard-compare',
                  checked: model.compare,
                  onCheckedChange: (on) =>
                    BlockMetricsDashboardState.BlockMetricsDashboardMessage.ToggledCompare({ on }),
                  label: v.compareText,
                }),
              ),
            h.text.style(mutedText).children(v.peakText),
            h.view.style({ flexDirection: 'row', gap: 8 }).children(
              h.view
                .prop('accessible', false)
                .style({
                  width: 44,
                  height: 220,
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                })
                .children(
                  ticks.map((t, k) => h.text.key(`tick-${k}`).style(smallMuted).children(money(t))),
                ),
              h.view.style({ flex: 1, gap: 6 }).children(
                Pan(h, {
                  element: h.view
                    .style({ height: 220, width: '100%' })
                    .on('layout', ({ layout }) =>
                      BlockMetricsDashboardState.BlockMetricsDashboardMessage.MeasuredChart({
                        width: layout.width,
                        height: layout.height,
                      }),
                    )
                    .on('pointerDown', ({ offsetX }) =>
                      BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartHovered({
                        index: indexAtX(offsetX),
                      }),
                    )
                    .on('pointerMove', ({ offsetX }) =>
                      BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartHovered({
                        index: indexAtX(offsetX),
                      }),
                    ),
                  props: { threshold: 2, axis: 'x' },
                  onMove: (g) =>
                    BlockMetricsDashboardState.BlockMetricsDashboardMessage.ChartHovered({
                      index: indexAtX(g.moveX),
                    }),
                }).children(
                  BlockMetricsDashboardSvg.dashboardTrendSvg({
                    current: w.current,
                    before: w.before,
                    compare: model.compare,
                    domainLow,
                    domainHigh,
                    width: model.chartWidth,
                    height: model.chartHeight,
                    chartAt,
                    lineColor: theme.line,
                    fgColor: theme.fg,
                    surfaceColor: theme.surface,
                    fill: theme.data1Fill,
                    ink: theme.data1Ink,
                    muted: theme.fgMuted,
                  }),
                ),
                h.view
                  .prop('accessible', false)
                  .style({ flexDirection: 'row', justifyContent: 'space-between' })
                  .children(
                    h.text.style(smallMuted).children(firstDate ? v.monthDay(firstDate) : ''),
                    h.text.style(smallMuted).children(midDate ? v.monthDay(midDate) : ''),
                    h.text.style(smallMuted).children(lastDate ? v.monthDay(lastDate) : ''),
                  ),
              ),
            ),
            activeText !== '' && h.text.style(smallMuted).children(activeText),
          ),
        p.splits.length > 0 &&
          h.view
            .style({ padding: 20, gap: 20 })
            .children(p.splits.map((split) => splitSection(v, split))),
      );
    };

    return h.view
      .key('metrics-dashboard')
      .prop('accessibilityLabel', p.title)
      .prop('accessibilityState', { busy: p.status === 'loading' })
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 12,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({ gap: 2 })
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children(p.title),
                p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
              ),
            p.ranges.length > 1 &&
              blockRangePicker(h, {
                key: 'metrics-dashboard-range',
                label: labels.range,
                options: p.ranges,
                value: p.range ?? model.range,
                onChange: (r) =>
                  BlockMetricsDashboardState.BlockMetricsDashboardMessage.PickedRange({ range: r }),
              }),
          ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry
            ? BlockMetricsDashboardState.BlockMetricsDashboardMessage.Retried()
            : undefined,
          empty: p.empty,
          isEmpty: view === null,
          labels,
          rows: 4,
          ready: () => (view === null ? null : body(view)),
        }),
      );
  },
});

/**
 * Metrics dashboard: pick a range and a figure, read its trend against the
 * period before, and see where it came from.
 */
export function blockMetricsDashboard<M>(h: ThemedH<M>, options: BlockMetricsDashboardOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMetricsDashboardState.blockMetricsDashboardProps(options),
    onEmit: BlockMetricsDashboardState.blockMetricsDashboardEmit(options),
  });
}
