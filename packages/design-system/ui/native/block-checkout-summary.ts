import * as Native from '@effect/ui-native/Native';
import * as BlockCheckoutSummaryData from '@repo/design-system/ui/block-checkout-summary-data';
import type { BlockCheckoutSummaryOptions } from '@repo/design-system/ui/block-checkout-summary-options';
import * as BlockCheckoutSummaryState from '@repo/design-system/ui/block-checkout-summary-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { radioGroup } from '@repo/design-system/ui/native/radio-group';
import { separator } from '@repo/design-system/ui/native/separator';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Calendar, Check, CircleCheck, Lock, ShieldCheck } from 'lucide';

const Control = Native.component({
  ...BlockCheckoutSummaryState.blockCheckoutSummarySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCheckoutSummaryState.blockCheckoutSummaryState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { amounts, card, appliedPromo } =
      BlockCheckoutSummaryState.blockCheckoutSummaryView(model);
    const blue = nativeColor('oklch(0.707 0.165 254.624)');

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

    const row = (label: string, value: string, success = false) =>
      h.view
        .key(label)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        })
        .children(
          h.text.style(mutedText).children(label),
          h.text
            .style({
              ...bodyText,
              fontVariant: ['tabular-nums'],
              ...(success ? { color: theme.successFg } : {}),
            })
            .children(value),
        );

    const planLine = h.view
      .style({ flexDirection: 'row', alignItems: 'flex-start', gap: 12 })
      .children(
        h.view
          .style({
            width: 48,
            height: 48,
            borderRadius: 8,
            backgroundColor: blue,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(icon(h, { icon: Calendar, size: 20, color: '#ffffff' })),
        h.view
          .style({ flex: 1, minWidth: 0 })
          .children(
            h.text
              .style({ ...bodyText, fontSize: 16, lineHeight: 24, fontWeight: '500' })
              .children('Fernhill Practice, yearly'),
            h.text.style(mutedText).children('6 practitioner seats, renews Nov 11, 2027'),
          ),
        h.text
          .style({
            ...bodyText,
            fontWeight: '500',
            lineHeight: 24,
            fontVariant: ['tabular-nums'],
          })
          .children(BlockCheckoutSummaryData.usd(BlockCheckoutSummaryData.SUBTOTAL)),
      );

    if (model.paid) {
      return h.view.style({ ...chrome.card.view, padding: 20, gap: 20 }).children(
        h.view
          .prop('role', 'status')
          .style({ alignItems: 'center', gap: 10, paddingVertical: 16 })
          .children(
            h.view
              .style({
                width: 48,
                height: 48,
                borderRadius: 9999,
                backgroundColor: theme.press,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(icon(h, { icon: CircleCheck, size: 24, color: theme.successFg })),
            h.text
              .style({ ...bodyText, fontSize: 18, lineHeight: 24, fontWeight: '600' })
              .children('Payment received'),
            h.text
              .style({ ...mutedText, textAlign: 'center' })
              .children(
                `${BlockCheckoutSummaryData.usd(amounts.total)} charged to ${card.name.replace('ending ', '•••• ')}.`,
              ),
          ),
        planLine,
        separator(h),
        h.view
          .style({ gap: 8 })
          .children(
            row('Subtotal', BlockCheckoutSummaryData.usd(amounts.subtotal)),
            amounts.discount > 0 &&
              row(`Promo ${model.applied}`, `-${BlockCheckoutSummaryData.usd(amounts.discount)}`),
            row('Sales tax, 8.875%', BlockCheckoutSummaryData.usd(amounts.tax)),
          ),
        separator(h),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
          })
          .children(
            h.text.style({ ...bodyText, fontWeight: '500' }).children('Total paid'),
            h.text
              .style({
                ...bodyText,
                fontSize: 24,
                lineHeight: 32,
                fontWeight: '500',
                fontVariant: ['tabular-nums'],
              })
              .children(BlockCheckoutSummaryData.usd(amounts.total)),
          ),
      );
    }

    const promoFeedback = (() => {
      if (model.applied !== null && appliedPromo !== undefined) {
        return h.view
          .prop('role', 'status')
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
              .children(
                icon(h, { icon: Check, size: 14, color: theme.successFg }),
                h.text
                  .style({ ...smallMuted, color: theme.successFg })
                  .children(`${model.applied} applied, ${appliedPromo.label}.`),
              ),
            button(h, {
              variant: 'link',
              label: 'Remove',
              onPress: BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.RemovedCode(),
            }),
          );
      }
      if (model.error !== null) {
        return h.text.style({ ...smallMuted, color: theme.errorFg }).children(model.error);
      }
      return h.text.style(smallMuted).children('Try SPRING15 or NEWCLINIC.');
    })();

    return h.view.style({ ...chrome.card.view, padding: 20, gap: 18 }).children(
      h.text
        .style({ ...bodyText, fontSize: 18, lineHeight: 24, fontWeight: '500' })
        .children('Order summary'),
      planLine,
      h.view.style({ gap: 8 }).children(
        h.view.style({ flexDirection: 'row', gap: 8, alignItems: 'center' }).children(
          h.view.style({ flex: 1, minWidth: 0 }).children(
            input(h, {})
              .prop('value', model.draft)
              .prop('placeholder', 'Promo code')
              .prop('accessibilityLabel', 'Promo code')
              .prop('autoCapitalize', 'characters')
              .on('input', ({ value }) =>
                BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.EditedCode({ value }),
              ),
          ),
          button(h, {
            variant: 'secondary',
            label: 'Apply',
            onPress: BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.AppliedCode(),
          }),
        ),
        promoFeedback,
      ),
      separator(h),
      h.view
        .style({ gap: 10 })
        .children(
          row('Subtotal', BlockCheckoutSummaryData.usd(amounts.subtotal)),
          amounts.discount > 0 &&
            row(
              `Promo ${model.applied}`,
              `-${BlockCheckoutSummaryData.usd(amounts.discount)}`,
              true,
            ),
          row('Sales tax, 8.875%', BlockCheckoutSummaryData.usd(amounts.tax)),
        ),
      separator(h),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
        })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Total due today'),
          h.text
            .style({
              ...bodyText,
              fontSize: 24,
              lineHeight: 32,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
            })
            .children(BlockCheckoutSummaryData.usd(amounts.total)),
        ),
      h.view.style({ gap: 10 }).children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children('Pay with'),
        radioGroup(h, {
          key: 'checkout-summary-card',
          variant: 'card',
          value: model.card,
          onValueChange: (next) =>
            BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.PickedCard({ card: next }),
          attrs: { 'aria-label': 'Pay with' },
          view: (g) =>
            g.root().children(
              BlockCheckoutSummaryData.CARDS.map((c) =>
                g.item(c.id, {
                  disabled: c.expired,
                  label: c.name,
                  description: c.note,
                }),
              ),
            ),
        }),
      ),
      h.view.style({ alignItems: 'center', gap: 10 }).children(
        button(h, {
          size: 'lg',
          label: `Pay ${BlockCheckoutSummaryData.usd(amounts.total)}`,
          onPress: BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.Paid(),
        }).children(icon(h, { icon: Lock, size: 14, color: theme.onAccent })),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
          .children(
            icon(h, { icon: ShieldCheck, size: 14, color: theme.fgMuted }),
            h.text
              .style(smallMuted)
              .children('Payments are encrypted. Fernhill never stores card numbers.'),
          ),
      ),
    );
  },
});

/** Order summary with promo code, tax breakdown, saved card picker, and receipt state. */
export function blockCheckoutSummary<M>(h: ThemedH<M>, options: BlockCheckoutSummaryOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
