import { Pressable } from '@effect/ui-native/kit';
import * as BlockUsageBillingData from '@repo/design-system/ui/block-usage-billing-data';
import type { MeterItem } from '@repo/design-system/ui/block-usage-billing-data';
import * as BlockUsageBillingState from '@repo/design-system/ui/block-usage-billing-state';
import type { BillingAlert } from '@repo/design-system/ui/block-usage-billing-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Download, Plus, Trash2, TriangleAlert } from 'lucide';

type H = ThemedH<typeof BlockUsageBillingState.BlockUsageBillingMessage.Type>;

export function renderNativeBillingMeter(h: H, m: MeterItem) {
  const { theme } = h.reads;
  const pct = Math.min(100, Math.round((m.used / m.limit) * 100));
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

  return h.view
    .key(m.id)
    .style({ gap: 8 })
    .children(
      h.text.style({ ...bodyText, fontWeight: '500' }).children(m.label),
      h.text
        .style(bodyText)
        .children(
          `${BlockUsageBillingData.fmtNum(m.used)} ${m.unit}`,
          h.text
            .style(mutedText)
            .children(` of ${BlockUsageBillingData.fmtNum(m.limit)} ${m.unit}`),
        ),
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'progressbar')
        .prop(
          'accessibilityLabel',
          `${m.label}: ${BlockUsageBillingData.fmtNum(m.used)} of ${BlockUsageBillingData.fmtNum(m.limit)} ${m.unit}`,
        )
        .prop('accessibilityValue', { min: 0, max: 100, now: pct })
        .style({
          height: 8,
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          backgroundColor: theme.press,
          overflow: 'hidden',
        })
        .children(
          h.view.style({
            height: 8,
            width: `${pct}%`,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            backgroundColor: nativeColor(m.color),
          }),
        ),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
        .children(
          m.tone !== 'ok' &&
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: theme.warningTint,
              })
              .children(
                icon(h, { icon: TriangleAlert, size: 12, color: theme.warningFg }),
                h.text
                  .style({ ...smallMuted, fontWeight: '500', color: theme.warningFg })
                  .children(m.tone === 'over' ? 'Over the limit' : 'Near the limit'),
              ),
          h.text
            .style(smallMuted)
            .children(
              m.tone === 'over'
                ? `${BlockUsageBillingData.fmtNum(m.used - m.limit)} ${m.unit} over. Then ${BlockUsageBillingData.fmtUnitPrice(m.overPrice)} a ${m.per}.`
                : `Then ${BlockUsageBillingData.fmtUnitPrice(m.overPrice)} a ${m.per}`,
            ),
        ),
    );
}

export function renderNativeBillingAlerts(h: H, alerts: ReadonlyArray<BillingAlert>) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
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
  const atMaxAlerts = alerts.length >= BlockUsageBillingData.MAX_ALERTS;

  return h.view
    .style({ padding: 20, gap: 14, borderBottomWidth: 1, borderColor: theme.line })
    .children(
      h.view
        .style({ gap: 2 })
        .children(
          h.text.style({ ...bodyText, fontWeight: '600' }).children('Spend alerts'),
          h.text.style(mutedText).children('We tell you when spend passes each amount.'),
        ),
      ...alerts.map((alert) => {
        const value = BlockUsageBillingState.alertValue(alert);
        return h.view
          .key(`alert-${alert.id}`)
          .style({ gap: 8 })
          .children(
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
              .children(
                h.text.style(mutedText).children('$'),
                h.input
                  .value(alert.amount)
                  .prop(
                    'accessibilityLabel',
                    `Alert amount, ${BlockUsageBillingData.fmtUsd0(value)}`,
                  )
                  .prop('keyboardType', 'number-pad')
                  .style({
                    height: 36,
                    width: 84,
                    paddingHorizontal: 10,
                    borderRadius: 6,
                    backgroundColor: theme.bg,
                    color: theme.fg,
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 16,
                    fontVariant: ['tabular-nums'],
                  })
                  .on('input', ({ value: next }: { readonly value: string }) =>
                    BlockUsageBillingState.BlockUsageBillingMessage.EditedAlert({
                      id: alert.id,
                      value: next,
                    }),
                  ),
                h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 4, flex: 1 }).children(
                  BlockUsageBillingData.BILLING_CHANNELS.map((c) => {
                    const on = alert.channels.includes(c.id);
                    return Pressable(h, {
                      onPress: BlockUsageBillingState.BlockUsageBillingMessage.ToggledChannel({
                        id: alert.id,
                        channel: c.id,
                      }),
                      props: { pressedStyle: { opacity: 0.85 } },
                    })
                      .key(`${alert.id}-${c.id}`)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', c.label)
                      .prop('accessibilityState', { selected: on })
                      .style({
                        ...chrome.button.view,
                        ...(on ? chrome.secondary.view : chrome.ghost.view),
                        height: 32,
                        paddingHorizontal: 8,
                        gap: 6,
                      })
                      .children(
                        icon(h, { icon: c.icon, size: 14, color: theme.fg }),
                        h.text.style({ ...bodyText, fontWeight: '500' }).children(c.label),
                      );
                  }),
                ),
                Pressable(h, {
                  onPress: BlockUsageBillingState.BlockUsageBillingMessage.RemovedAlert({
                    id: alert.id,
                  }),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop(
                    'accessibilityLabel',
                    `Remove the ${BlockUsageBillingData.fmtUsd0(value)} alert`,
                  )
                  .style({ ...chrome.button.view, ...chrome.ghost.view, width: 32, height: 32 })
                  .children(icon(h, { icon: Trash2, size: 14, color: theme.fg })),
              ),
            h.text
              .style(smallMuted)
              .children(
                `${Math.round((value / BlockUsageBillingData.BILLING_BUDGET) * 100)}% of the budget. ${BlockUsageBillingData.reachedOn(value)}`,
              ),
          );
      }),
      (atMaxAlerts
        ? h.view
        : Pressable(h, {
            onPress: BlockUsageBillingState.BlockUsageBillingMessage.AddedAlert(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Add an alert')
        .prop('accessibilityState', { disabled: atMaxAlerts })
        .style({
          ...chrome.button.view,
          ...chrome.h8.view,
          ...chrome.ghost.view,
          alignSelf: 'flex-start',
          ...(atMaxAlerts && chrome.disabled.view),
        })
        .children(
          icon(h, { icon: Plus, size: 14, color: theme.fg }),
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Add an alert'),
        ),
    );
}

export function renderNativeBillingInvoices(h: H, notice: string) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const bodyText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  return h.view.style({ padding: 20, gap: 12 }).children(
    h.text.style({ ...bodyText, fontWeight: '600' }).children('Past invoices'),
    ...BlockUsageBillingData.BILLING_INVOICES.map((inv) =>
      h.view
        .key(inv.date)
        .style({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(inv.date),
              h.text.style(smallMuted).children('Practice, usage'),
            ),
          h.view.style({ alignItems: 'flex-end' }).children(
            h.text.style({ ...bodyText, fontWeight: '500' }).children(
              rollingNumber(h, {
                key: `invoice-${inv.date}`,
                text: BlockUsageBillingData.fmtUsd0(inv.amount),
              }),
            ),
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
              .children(
                icon(h, { icon: Check, size: 12, color: theme.successFg }),
                h.text.style({ ...smallMuted, color: theme.successFg }).children('Paid'),
              ),
          ),
          Pressable(h, {
            onPress: BlockUsageBillingState.BlockUsageBillingMessage.Downloaded({ date: inv.date }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `Download invoice, ${inv.date}`)
            .style({ ...chrome.button.view, ...chrome.ghost.view, width: 32, height: 32 })
            .children(icon(h, { icon: Download, size: 14, color: theme.fg })),
        ),
    ),
    h.text.prop('accessibilityLiveRegion', 'polite').style(smallMuted).children(notice),
  );
}
