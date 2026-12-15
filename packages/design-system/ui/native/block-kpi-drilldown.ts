import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockKpiDrilldownOptions } from '@repo/design-system/ui/block-kpi-drilldown-options';
import * as BlockKpiDrilldownState from '@repo/design-system/ui/block-kpi-drilldown-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { icon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import * as BlockKpiDrilldownDetail from '@repo/design-system/ui/native/internal/block-kpi-drilldown-detail';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Maximize2 } from 'lucide';

const Control = Native.component({
  ...BlockKpiDrilldownState.blockKpiDrilldownSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockKpiDrilldownState.blockKpiDrilldownState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const { range, labels, tiles, detail, beforeText } =
      BlockKpiDrilldownState.blockKpiDrilldownView(p, model);

    return h.view
      .prop('accessibilityLabel', p.title)
      .prop('accessibilityState', { busy: p.status === 'loading' })
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            ...chrome.header.view,
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 10,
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
            h.view
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                width: '100%',
              })
              .children(
                switchControl(h, {
                  key: 'kpi-drilldown-before',
                  label: labels.showBefore,
                  checked: model.before,
                  onCheckedChange: (on) =>
                    BlockKpiDrilldownState.BlockKpiDrilldownMessage.ToggledBefore({ on }),
                }),
                p.ranges.length > 1 &&
                  blockRangePicker(h, {
                    key: 'kpi-drilldown-range',
                    label: labels.range,
                    options: p.ranges,
                    value: range,
                    onChange: (value) =>
                      BlockKpiDrilldownState.BlockKpiDrilldownMessage.PickedRange({ range: value }),
                  }),
              ),
          ),
        statusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry ? BlockKpiDrilldownState.BlockKpiDrilldownMessage.Retried() : undefined,
          empty: p.empty,
          isEmpty: tiles.length === 0,
          labels,
          rows: 4,
          ready: () =>
            detail === null
              ? h.view
                  .key('tiles')
                  .style({ padding: 8, gap: 8 })
                  .children(
                    ...tiles.map((t) => {
                      const k = t.metric;
                      return Pressable(h, {
                        onPress: BlockKpiDrilldownState.BlockKpiDrilldownMessage.Opened({
                          id: k.id,
                        }),
                        props: { pressedStyle: { opacity: 0.85 } },
                      })
                        .key(k.id)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'button')
                        .prop(
                          'accessibilityLabel',
                          `${k.label}: ${t.totalText}, ${t.delta.comparable ? `${t.delta.up ? '+' : '−'}${t.delta.text} ${labels.vsBefore}` : t.delta.text}`,
                        )
                        .prop('accessibilityHint', labels.openDetail)
                        .style({
                          padding: 16,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderStyle: 'solid',
                          borderColor: theme.line,
                          gap: 6,
                        })
                        .children(
                          h.view
                            .style({
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            })
                            .children(
                              h.text
                                .prop('numberOfLines', 1)
                                .style({
                                  flexShrink: 1,
                                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                                  fontSize: 14,
                                  color: theme.fgMuted,
                                })
                                .children(k.label),
                              icon(h, { icon: Maximize2, size: 14, color: theme.fgMuted }),
                            ),
                          rollingNumber(h, { key: `${k.id}-value`, text: t.totalText }),
                          h.view
                            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                            .children(
                              BlockKpiDrilldownDetail.kpiNativeDeltaBadge(h, theme, t.delta),
                              h.text
                                .style({
                                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                                  fontSize: 12,
                                  color: theme.fgMuted,
                                })
                                .children(labels.vsBefore),
                            ),
                          ChartSvg.chartSurface
                            .style({ width: '100%', height: 40, marginTop: 6 })
                            .prop('vbWidth', 100)
                            .prop('vbHeight', 100)
                            .prop('bbWidth', 280)
                            .prop('bbHeight', 40)
                            .children(
                              ChartSvg.chartPath
                                .prop('d', t.sparkPath)
                                .prop('fill', 'none')
                                .prop('stroke', theme.fgMuted)
                                .prop('strokeWidth', 1.25),
                            ),
                        );
                    }),
                  )
              : BlockKpiDrilldownDetail.kpiNativeDetailView(h, theme, detail, labels, {
                  before: `${labels.vs} ${beforeText(detail.totalBefore)} ${labels.before}`,
                  breakdownTitle: p.breakdownTitle,
                }),
        }),
      );
  },
});

/**
 * Clinic activity at a glance: a tile per metric with its total, its change
 * against the period before and a sparkline. A tile opens its chart against
 * the period before and a list of its parts; Close goes back.
 */
export function blockKpiDrilldown<M>(h: ThemedH<M>, options: BlockKpiDrilldownOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockKpiDrilldownState.blockKpiDrilldownProps(options),
    onEmit: BlockKpiDrilldownState.blockKpiDrilldownEmit(options),
  });
}
