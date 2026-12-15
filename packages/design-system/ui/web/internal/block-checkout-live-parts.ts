import * as BlockCheckoutLiveData from '@repo/design-system/ui/block-checkout-live-data';
import type {
  BlockCheckoutLiveModel,
  blockCheckoutLiveView,
} from '@repo/design-system/ui/block-checkout-live-state';
import * as BlockCheckoutLiveState from '@repo/design-system/ui/block-checkout-live-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockCheckoutLivePartsWeb as web } from '@repo/design-system/ui/web/internal/block-checkout-live-parts.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { separator } from '@repo/design-system/ui/web/separator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleCheck, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type Order = ReturnType<typeof blockCheckoutLiveView>;

function sumRow(
  h: Html.H<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  label: string,
  value: string,
  success = false,
) {
  return h.div
    .key(label)
    .class(css(web.sumRow))
    .children(
      h.span.class(css(web.sumLabel)).children(label),
      h.span
        .class(css(success ? web.sumValueSuccess : web.sumValue))
        .children(rollingNumber(h, { key: `sum-${label}`, text: value })),
    );
}

function lineItem(
  h: Html.H<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  title: string,
  detail: string,
  amount: string,
) {
  return h.div
    .key(title)
    .class(css(web.lineRow))
    .children(
      h.div.children(
        h.p.class(css(web.lineTitle)).children(title),
        h.p.class(css(web.lineDetail)).children(detail),
      ),
      h.p
        .class(css(web.lineAmount))
        .children(rollingNumber(h, { key: `line-${title}`, text: amount })),
    );
}

function summaryLinesFor(
  h: Html.H<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
) {
  const unit = order.months === 1 ? 'month' : 'months';
  const rows = [
    lineItem(
      h,
      `${order.plan.name} plan`,
      `${model.seats} ${model.seats === 1 ? 'seat' : 'seats'} at ${BlockCheckoutLiveData.usd(order.seatPrice)} for ${order.months} ${unit}`,
      BlockCheckoutLiveData.usd(order.planTotal),
    ),
    ...order.addons.map((a) =>
      lineItem(
        h,
        a.name,
        `${BlockCheckoutLiveData.usd(a.monthly).replace('.00', '')} a month for ${order.months} ${unit}`,
        BlockCheckoutLiveData.usd(a.total),
      ),
    ),
  ];
  return rows.flatMap((l, i) => (i === 0 ? [l] : [separator(h), l]));
}

export function summaryAside(
  h: Html.H<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
) {
  const couponBlock = (() => {
    if (model.coupon !== null) {
      return h.div.class(css(web.couponStatus)).children(
        h.span.children(
          `${model.coupon} applied, ${(BlockCheckoutLiveData.COUPONS[model.coupon] ?? 0) * 100}% off`,
        ),
        button(h, { variant: 'ghost', size: 'sm', className: css(web.couponRemove) })
          .attr('type', 'button')
          .on('click', BlockCheckoutLiveState.BlockCheckoutLiveMessage.RemovedCoupon())
          .children('Remove'),
      );
    }
    if (model.couponOpen) {
      return h.form
        .attr('aria-label', 'Apply coupon')
        .class(css(web.couponForm))
        .on('submit', BlockCheckoutLiveState.BlockCheckoutLiveMessage.AppliedCoupon(), {
          preventDefault: true,
        })
        .children(
          h.div.class(css(web.couponFormRow)).children(
            input(h, { size: 'sm' })
              .attr('type', 'text')
              .attr('aria-label', 'Coupon code')
              .attr('placeholder', 'Coupon code (try WELCOME10)')
              .attr('autocomplete', 'off')
              .value(model.couponDraft)
              .on('input', ({ value }) =>
                BlockCheckoutLiveState.BlockCheckoutLiveMessage.EditedCoupon({ value }),
              ),
            button(h, { variant: 'secondary', size: 'sm' })
              .attr('type', 'submit')
              .children('Apply'),
          ),
          model.couponError !== null &&
            h.p.class(css(web.couponError)).attr('role', 'alert').children(model.couponError),
        );
    }
    return button(h, { variant: 'ghost', className: css(web.couponAddBtn) })
      .attr('type', 'button')
      .on('click', BlockCheckoutLiveState.BlockCheckoutLiveMessage.OpenedCoupon())
      .children(icon(h, { icon: Plus, size: 14 }), 'Add a coupon');
  })();

  return h.aside
    .class(css(web.aside))
    .attr('aria-label', 'Order summary')
    .children(
      h.h2.class(css(web.asideTitle)).children('Order summary'),
      h.div.children(summaryLinesFor(h, model, order)),
      separator(h),
      couponBlock,
      h.div
        .class(css(web.sumList))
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
      h.div.class(css(web.totalRow)).children(
        h.span.class(css(web.totalLabel)).children('Due today'),
        h.span
          .class(css(web.totalValue))
          .attr('aria-live', 'polite')
          .children(
            rollingNumber(h, { key: 'order-total', text: BlockCheckoutLiveData.usd(order.total) }),
          ),
      ),
    );
}

export function receiptCard(
  h: Html.H<typeof BlockCheckoutLiveState.BlockCheckoutLiveMessage.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
  method: string,
  className?: string,
) {
  return h.div.class(css(web.receiptWrap), className).children(
    h.div
      .class(css(web.receiptCard))
      .attr('role', 'status')
      .children(
        h.div.class(css(web.receiptHead)).children(
          h.div
            .class(css(web.receiptBadge))
            .attr('aria-hidden', 'true')
            .children(icon(h, { icon: CircleCheck, size: 24 })),
          h.h2.class(css(web.receiptTitle)).children('Payment received'),
          h.p.class(css(web.receiptSub)).children(`Receipt sent to ${model.email.trim()}`),
        ),
        separator(h),
        h.div.children(summaryLinesFor(h, model, order)),
        separator(h),
        h.div.class(css(web.sumListCompact)).children(
          sumRow(h, 'Subtotal', BlockCheckoutLiveData.usd(order.subtotal)),
          order.discount > 0 &&
            sumRow(h, `Coupon ${model.coupon}`, `-${BlockCheckoutLiveData.usd(order.discount)}`),
          sumRow(h, 'Sales tax, 8%', BlockCheckoutLiveData.usd(order.tax)),
          sumRow(h, 'Paid with', method),
          h.div.class(css(web.totalRowCompact)).children(
            h.span.class(css(web.totalLabel)).children('Total paid'),
            h.span.class(css(web.totalValue)).children(
              rollingNumber(h, {
                key: 'order-total',
                text: BlockCheckoutLiveData.usd(order.total),
              }),
            ),
          ),
        ),
        button(h, { variant: 'outline' })
          .attr('type', 'button')
          .on('click', BlockCheckoutLiveState.BlockCheckoutLiveMessage.Reset())
          .children('Start a new order'),
      ),
  );
}
