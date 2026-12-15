import * as BlockCheckoutLiveData from '@repo/design-system/ui/block-checkout-live-data';
import type {
  BlockCheckoutLiveModel,
  blockCheckoutLiveView,
} from '@repo/design-system/ui/block-checkout-live-state';
import * as BlockCheckoutLiveState from '@repo/design-system/ui/block-checkout-live-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { separator } from '@repo/design-system/ui/native/separator';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Plus } from 'lucide';

type Order = ReturnType<typeof blockCheckoutLiveView>;

function sumRow(
  h: ThemedH<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  label: string,
  value: string,
  success = false,
) {
  const { theme } = h.reads;
  const textStyle = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  return h.view
    .key(label)
    .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 })
    .children(
      h.text.style({ ...textStyle, color: theme.fgMuted }).children(label),
      h.text
        .style({
          ...textStyle,
          fontVariant: ['tabular-nums'],
          ...(success ? { color: theme.successFg } : {}),
        })
        .children(rollingNumber(h, { key: `sum-${label}`, text: value })),
    );
}

function summaryLinesFor(
  h: ThemedH<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
) {
  const { theme } = h.reads;
  const unit = order.months === 1 ? 'month' : 'months';
  const lineItem = (title: string, detail: string, amount: string) =>
    h.view
      .key(title)
      .style({
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
        paddingVertical: 10,
      })
      .children(
        h.view.style({ flex: 1, minWidth: 0 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              lineHeight: 20,
              fontWeight: '500',
              color: theme.fg,
            })
            .children(title),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              lineHeight: 16,
              color: theme.fgMuted,
            })
            .children(detail),
        ),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            lineHeight: 20,
            fontWeight: '500',
            color: theme.fg,
            fontVariant: ['tabular-nums'],
          })
          .children(rollingNumber(h, { key: `line-${title}`, text: amount })),
      );

  const rows = [
    lineItem(
      `${order.plan.name} plan`,
      `${model.seats} ${model.seats === 1 ? 'seat' : 'seats'} at ${BlockCheckoutLiveData.usd(order.seatPrice)} for ${order.months} ${unit}`,
      BlockCheckoutLiveData.usd(order.planTotal),
    ),
    ...order.addons.map((a) =>
      lineItem(
        a.name,
        `${BlockCheckoutLiveData.usd(a.monthly).replace('.00', '')} a month for ${order.months} ${unit}`,
        BlockCheckoutLiveData.usd(a.total),
      ),
    ),
  ];
  return rows.flatMap((l, i) => (i === 0 ? [l] : [separator(h), l]));
}

export function summaryCard(
  h: ThemedH<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const couponBlock = (() => {
    if (model.coupon !== null) {
      return h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 8,
          gap: 8,
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              color: theme.successFg,
            })
            .children(
              `${model.coupon} applied, ${(BlockCheckoutLiveData.COUPONS[model.coupon] ?? 0) * 100}% off`,
            ),
          button(h, {
            variant: 'ghost',
            size: 'sm',
            label: 'Remove',
            onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.RemovedCoupon(),
          }),
        );
    }
    if (model.couponOpen) {
      return h.view.style({ gap: 6, paddingVertical: 8 }).children(
        h.view.style({ flexDirection: 'row', gap: 8, alignItems: 'center' }).children(
          h.view.style({ flex: 1, minWidth: 0 }).children(
            input(h, { size: 'sm' })
              .prop('value', model.couponDraft)
              .prop('placeholder', 'Coupon code (try WELCOME10)')
              .prop('accessibilityLabel', 'Coupon code')
              .on('input', ({ value }) =>
                BlockCheckoutLiveState.BlockCheckoutLiveMessage.EditedCoupon({ value }),
              ),
          ),
          button(h, {
            variant: 'secondary',
            size: 'sm',
            label: 'Apply',
            onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.AppliedCoupon(),
          }),
        ),
        model.couponError !== null &&
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              color: theme.errorFg,
            })
            .children(model.couponError),
      );
    }
    return button(h, {
      variant: 'ghost',
      label: 'Add a coupon',
      onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.OpenedCoupon(),
    }).children(icon(h, { icon: Plus, size: 14, color: theme.fg }));
  })();

  return h.view.style({ ...chrome.card.view, padding: 20, gap: 4 }).children(
    h.text
      .style({
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: 16,
        fontWeight: '500',
        color: theme.fg,
        marginBottom: 4,
      })
      .children('Order summary'),
    h.view.children(summaryLinesFor(h, model, order)),
    separator(h),
    couponBlock,
    h.view
      .style({ gap: 10, paddingVertical: 12 })
      .children(
        sumRow(h, 'Subtotal', BlockCheckoutLiveData.usd(order.subtotal)),
        order.discount > 0 &&
          sumRow(
            h,
            `Coupon ${model.coupon}`,
            `-${BlockCheckoutLiveData.usd(order.discount)}`,
            true,
          ),
        sumRow(h, 'Sales tax, 8%', BlockCheckoutLiveData.usd(order.tax)),
      ),
    separator(h),
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        paddingTop: 12,
      })
      .children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Due today'),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 24,
            lineHeight: 32,
            fontWeight: '500',
            color: theme.fg,
            fontVariant: ['tabular-nums'],
          })
          .children(
            rollingNumber(h, { key: 'order-total', text: BlockCheckoutLiveData.usd(order.total) }),
          ),
      ),
  );
}

export function receiptView(
  h: ThemedH<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
  method: string,
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  return h.view
    .prop('role', 'status')
    .style({ ...chrome.card.view, padding: 24, gap: 20 })
    .children(
      h.view.style({ alignItems: 'center', gap: 8 }).children(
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
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 18,
            fontWeight: '600',
            color: theme.fg,
          })
          .children('Payment received'),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            color: theme.fgMuted,
          })
          .children(`Receipt sent to ${model.email.trim()}`),
      ),
      separator(h),
      h.view.children(summaryLinesFor(h, model, order)),
      separator(h),
      h.view.style({ gap: 8 }).children(
        sumRow(h, 'Subtotal', BlockCheckoutLiveData.usd(order.subtotal)),
        order.discount > 0 &&
          sumRow(h, `Coupon ${model.coupon}`, `-${BlockCheckoutLiveData.usd(order.discount)}`),
        sumRow(h, 'Sales tax, 8%', BlockCheckoutLiveData.usd(order.tax)),
        sumRow(h, 'Paid with', method),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            paddingTop: 4,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Total paid'),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 24,
                lineHeight: 32,
                fontWeight: '500',
                color: theme.fg,
                fontVariant: ['tabular-nums'],
              })
              .children(
                rollingNumber(h, {
                  key: 'order-total',
                  text: BlockCheckoutLiveData.usd(order.total),
                }),
              ),
          ),
      ),
      button(h, {
        variant: 'outline',
        label: 'Start a new order',
        onPress: BlockCheckoutLiveState.BlockCheckoutLiveMessage.Reset(),
      }),
    );
}
