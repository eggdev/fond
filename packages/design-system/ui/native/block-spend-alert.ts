import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockSpendAlertData from '@repo/design-system/ui/block-spend-alert-data';
import type { BlockSpendAlertOptions } from '@repo/design-system/ui/block-spend-alert-options';
import * as BlockSpendAlertState from '@repo/design-system/ui/block-spend-alert-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Minus, Plus } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSpendAlertState.blockSpendAlertSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSpendAlertState.blockSpendAlertState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { budget, alertAmount, at, status, channels } =
      BlockSpendAlertState.blockSpendAlertView(model);
    const blue = nativeColor(BlockSpendAlertData.SPEND_BLUE);
    const blueTint = nativeColor(BlockColors.withAlpha(BlockSpendAlertData.SPEND_BLUE, 0.25));
    const violet = nativeColor(BlockSpendAlertData.ALERT_VIOLET);

    const stat = (label: string, value: string, color?: string) =>
      h.view.style({ alignItems: 'center', gap: 2 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 13,
            color: theme.fgMuted,
          })
          .children(label),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 18,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            color: color ?? theme.fg,
          })
          .children(rollingNumber(h, { key: `stat-${label}`, text: value })),
      );

    const stepButton = (key: string, label: string, delta: number, icon: typeof Plus) =>
      Pressable(h, {
        onPress: BlockSpendAlertState.BlockSpendAlertMessage.NudgedAlert({ delta }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
        .children(uiIcon(h, { icon, size: 14, color: theme.fg }));

    return h.view
      .key('spend-alert')
      .prop('accessibilityLabel', 'Reminder text budget')
      .style(chrome.card.view)
      .children(
        h.view
          .style(chrome.header.view)
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Reminder text budget'),
                h.text
                  .style(chrome.subtitle.text)
                  .children('Harbour Street clinic, every practitioner'),
              ),
            badge(h, { variant: status.variant, size: 'lg', label: status.label }),
          ),
        h.view.style({ padding: sp * 5, gap: sp * 5 }).children(
          h.view
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: sp * 4,
            })
            .children(
              h.view.style({ gap: sp * 1.5 }).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children('Monthly budget'),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 16,
                      color: theme.fgMuted,
                    })
                    .children('$'),
                  input(h, {})
                    .prop('accessibilityLabel', 'Monthly budget')
                    .prop('keyboardType', 'numeric')
                    .prop('value', model.budget)
                    .style({
                      width: 110,
                      backgroundColor: theme.bg,
                      fontVariant: ['tabular-nums'],
                    })
                    .on('input', ({ value }) =>
                      BlockSpendAlertState.BlockSpendAlertMessage.EditedBudget({ value }),
                    ),
                ),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                  })
                  .children('Resets on Dec 1'),
              ),
              h.view
                .style({ flexDirection: 'row', gap: sp * 5, paddingTop: sp * 2 })
                .children(
                  stat('Spent', BlockSpendAlertData.usd(BlockSpendAlertData.SPENT)),
                  stat('Forecast', BlockSpendAlertData.usd(BlockSpendAlertData.FORECAST)),
                  stat('Alert at', `${model.alertPct}%`, violet),
                ),
            ),
          h.view.style({ gap: sp * 2 }).children(
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'adjustable')
              .prop('accessibilityLabel', 'Alert threshold')
              .prop('accessibilityValue', {
                text: `${model.alertPct}% of the budget, ${BlockSpendAlertData.usd(alertAmount)}`,
              })
              .style({ height: sp * 10, justifyContent: 'center', position: 'relative' })
              .children(
                h.view
                  .style({
                    height: sp * 2.5,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    backgroundColor: blueTint,
                    overflow: 'hidden',
                    position: 'relative',
                  })
                  .children(
                    h.view.style({
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: 0,
                      width: `${at(BlockSpendAlertData.SPENT)}%`,
                      backgroundColor: blue,
                    }),
                    ...BlockSpendAlertData.TICKS.map((t) =>
                      h.view.key(`tick-${t}`).style({
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        width: 1,
                        left: `${at((budget * t) / 100)}%`,
                        backgroundColor: t === 100 ? theme.fg : theme.bg,
                      }),
                    ),
                  ),
                h.view.style({
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  width: 2,
                  left: `${at(alertAmount)}%`,
                  backgroundColor: violet,
                }),
              ),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              })
              .children(
                h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 3 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(`Spent, ${BlockSpendAlertData.usd(BlockSpendAlertData.SPENT)}`),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(`Forecast, ${BlockSpendAlertData.usd(BlockSpendAlertData.FORECAST)}`),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(`Alert, ${BlockSpendAlertData.usd(alertAmount)}`),
                ),
                h.view
                  .style({ flexDirection: 'row', gap: sp * 2 })
                  .children(
                    stepButton('dec-alert', 'Decrease alert threshold', -5, Minus),
                    stepButton('inc-alert', 'Increase alert threshold', 5, Plus),
                  ),
              ),
          ),
          h.view.style({ gap: sp * 2 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Send the alert to'),
            ...BlockSpendAlertData.ROWS.map((r, i) =>
              h.view
                .key(r.id)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 3,
                  paddingVertical: sp * 2.5,
                  borderBottomWidth: i < BlockSpendAlertData.ROWS.length - 1 ? 1 : 0,
                  borderColor: theme.line,
                })
                .children(
                  uiIcon(h, { icon: r.icon, size: 14, color: theme.fg }),
                  h.view.style({ flex: 1, minWidth: 0 }).children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        fontWeight: '500',
                        color: theme.fg,
                      })
                      .children(r.title),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(r.detail),
                  ),
                  switchControl(h, {
                    key: `spend-alert-${r.id}`,
                    attrs: { 'aria-label': r.title },
                    checked: model.on.includes(r.id),
                    onCheckedChange: (on) =>
                      BlockSpendAlertState.BlockSpendAlertMessage.ToggledRow({ id: r.id, on }),
                  }),
                ),
            ),
          ),
          h.view.style({ gap: sp * 2 }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Message preview'),
            h.view
              .prop('accessibilityLiveRegion', 'polite')
              .style({
                borderRadius: sp * 2,
                borderWidth: 1,
                borderColor: theme.line,
                paddingHorizontal: sp * 4,
                paddingVertical: sp * 3,
                gap: sp,
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                  })
                  .children(
                    channels.length === 0 ? 'No channel is on' : `To ${channels.join(', ')}`,
                  ),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fg,
                  })
                  .children(
                    `${BlockSpendAlertData.CLINIC} has reached ${model.alertPct}% (${BlockSpendAlertData.usd(alertAmount)}) of its ${BlockSpendAlertData.usd(budget)} reminder text budget for November. At this pace the month ends near ${BlockSpendAlertData.usd(BlockSpendAlertData.FORECAST)}.`,
                  ),
              ),
          ),
        ),
      );
  },
});

/**
 * Budget alert: set a monthly budget, drag the alert line on the spend bar,
 * and choose who hears about it.
 */
export function blockSpendAlert<M>(h: ThemedH<M>, options: BlockSpendAlertOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
