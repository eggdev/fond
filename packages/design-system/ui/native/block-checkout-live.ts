import * as Native from '@effect/ui-native/Native';
import * as BlockCheckoutLiveData from '@repo/design-system/ui/block-checkout-live-data';
import type { Period } from '@repo/design-system/ui/block-checkout-live-data';
import type { BlockCheckoutLiveOptions } from '@repo/design-system/ui/block-checkout-live-options';
import * as BlockCheckoutLiveState from '@repo/design-system/ui/block-checkout-live-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as BlockCheckoutLiveParts from '@repo/design-system/ui/native/internal/block-checkout-live-parts';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { numberInput } from '@repo/design-system/ui/native/number-input';
import { radioGroup } from '@repo/design-system/ui/native/radio-group';
import { separator } from '@repo/design-system/ui/native/separator';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CreditCard, Lock } from 'lucide';

const Control = Native.component({
  ...BlockCheckoutLiveState.blockCheckoutLiveSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCheckoutLiveState.blockCheckoutLiveState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const order = BlockCheckoutLiveState.blockCheckoutLiveView(model);
    if (model.paidWith !== null) {
      return BlockCheckoutLiveParts.receiptView(h, model, order, model.paidWith);
    }

    const blue = nativeColor('oklch(0.707 0.165 254.624)');
    const sectionTitle = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const mutedSmall = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const periodButton = (value: Period, label: string) =>
      button(h, {
        variant: model.period === value ? 'secondary' : 'ghost',
        size: 'sm',
        label,
        onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.PickedPeriod({ period: value }),
      });

    return h.view.style({ gap: 20, width: '100%' }).children(
      h.view.style({ gap: 12 }).children(
        h.view.style({ flexDirection: 'row', gap: 8 }).children(
          h.view.style({ flex: 1 }).children(
            button(h, {
              variant: 'outline',
              label: 'Pay with your wallet',
              onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.Paid({ method: 'wallet' }),
            }),
          ),
          h.view.style({ flex: 1 }).children(
            button(h, {
              variant: 'outline',
              label: 'Pay from your bank',
              onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.Paid({
                method: 'bank account',
              }),
            }),
          ),
        ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
          .children(
            h.view.style({ flex: 1 }).children(separator(h)),
            h.text.style(mutedSmall).children('Or pay with a saved card'),
            h.view.style({ flex: 1 }).children(separator(h)),
          ),
      ),
      h.view.style({ gap: 12 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          })
          .children(
            h.text.style(sectionTitle).children('Plan'),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                borderRadius: 9999,
                backgroundColor: theme.press,
                padding: 4,
              })
              .children(
                periodButton('monthly', 'Monthly'),
                periodButton('yearly', 'Yearly Save 20%'),
              ),
          ),
        radioGroup(h, {
          key: 'checkout-live-plan',
          variant: 'card',
          value: model.plan,
          onValueChange: (plan) =>
            BlockCheckoutLiveState.BlockCheckoutLiveMessage.PickedPlan({ plan }),
          attrs: { 'aria-label': 'Plan' },
          view: (g) =>
            g.root().children(
              BlockCheckoutLiveData.PLANS.map((p) => {
                const price = BlockCheckoutLiveData.cents(
                  model.period === 'yearly'
                    ? p.monthly * (1 - BlockCheckoutLiveData.YEARLY_DISCOUNT)
                    : p.monthly,
                );
                return g.item(p.id, {
                  label: `${p.name} · ${BlockCheckoutLiveData.usd(price)} a seat a month`,
                  description: p.blurb,
                });
              }),
            ),
        }),
        h.view
          .style({
            ...chrome.card.view,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 12,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(
                h.text.style(sectionTitle).children('Practitioner seats'),
                h.text
                  .style(mutedSmall)
                  .children(`${order.plan.name} holds up to ${order.plan.maxSeats}`),
              ),
            numberInput(h, {
              value: model.seats,
              min: 1,
              max: order.plan.maxSeats,
              attrs: { 'aria-label': 'Practitioner seats' },
              onChange: (seats) =>
                BlockCheckoutLiveState.BlockCheckoutLiveMessage.ChangedSeats({ seats }),
            }),
          ),
      ),
      h.view.style({ gap: 10 }).children(
        h.text.style(sectionTitle).children('Add-ons'),
        h.view.style(chrome.card.view).children(
          BlockCheckoutLiveData.ADDONS.map((a, i) =>
            h.view
              .key(a.id)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                ...(i > 0
                  ? { borderTopWidth: 1, borderStyle: 'solid', borderColor: theme.line }
                  : {}),
              })
              .children(
                NativeCheckbox.checkbox(h, {
                  key: a.id,
                  checked: model.addons.includes(a.id),
                  onCheckedChange: (on) =>
                    BlockCheckoutLiveState.BlockCheckoutLiveMessage.ToggledAddon({ id: a.id, on }),
                  attrs: { 'aria-label': a.name },
                }),
                h.view
                  .style({ flex: 1, minWidth: 0 })
                  .children(
                    h.text.style(sectionTitle).children(a.name),
                    h.text.style(mutedSmall).children(a.blurb),
                  ),
                h.text
                  .style({ ...sectionTitle, fontVariant: ['tabular-nums'] })
                  .children(`${BlockCheckoutLiveData.usd(a.monthly).replace('.00', '')} a month`),
              ),
          ),
        ),
      ),
      h.view.style({ gap: 10 }).children(
        h.text.style(sectionTitle).children('Payment'),
        h.view
          .style({
            ...chrome.card.view,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
          })
          .children(
            icon(h, { icon: CreditCard, size: 18, color: blue }),
            h.view.children(
              h.text.style(sectionTitle).children('Visa ending 4242'),
              h.text.style(mutedSmall).children('Saved on this account, expires 08/28'),
            ),
          ),
      ),
      h.view.style({ gap: 8 }).children(
        h.text.style(sectionTitle).children('Send the receipt to'),
        input(h, {})
          .prop('value', model.email)
          .prop('accessibilityLabel', 'Send the receipt to')
          .prop('keyboardType', 'email-address')
          .on('input', ({ value }) =>
            BlockCheckoutLiveState.BlockCheckoutLiveMessage.EditedEmail({ value }),
          ),
        model.emailError &&
          h.text
            .style({ ...mutedSmall, color: theme.errorFg })
            .children('Enter a valid email address.'),
        button(h, {
          size: 'lg',
          label: `Pay ${BlockCheckoutLiveData.usd(order.total)}`,
          onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.Paid({
            method: 'Visa ending 4242',
          }),
        }).children(icon(h, { icon: Lock, size: 14, color: theme.onAccent })),
      ),
      BlockCheckoutLiveParts.summaryCard(h, model, order),
    );
  },
});

/** Live checkout with plan, seat, add-on, coupon, and instant order summary. */
export function blockCheckoutLive<M>(h: ThemedH<M>, options: BlockCheckoutLiveOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
