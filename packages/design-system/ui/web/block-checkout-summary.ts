import * as BlockCheckoutSummaryData from '@repo/design-system/ui/block-checkout-summary-data';
import type { BlockCheckoutSummaryOptions } from '@repo/design-system/ui/block-checkout-summary-options';
import * as BlockCheckoutSummaryState from '@repo/design-system/ui/block-checkout-summary-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockCheckoutSummaryWeb as web } from '@repo/design-system/ui/web/internal/block-checkout-summary.stylex';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import { separator } from '@repo/design-system/ui/web/separator';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Calendar, Check, CircleCheck, CreditCard, Lock, ShieldCheck } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockCheckoutSummaryState.blockCheckoutSummarySpec).make({
  ...BlockCheckoutSummaryState.blockCheckoutSummaryState,
  view: (h, model) => {
    const { amounts, card, appliedPromo } =
      BlockCheckoutSummaryState.blockCheckoutSummaryView(model);
    const titleId = h.id('checkout-pay-with');

    const row = (label: string, value: string, success = false) =>
      h.div
        .key(label)
        .class(css(web.row))
        .children(
          h.span.class(css(web.rowLabel)).children(label),
          h.span.class(css(success ? web.rowValueSuccess : web.rowValue)).children(value),
        );

    const planLine = h.div.class(css(web.planLine)).children(
      h.div
        .class(css(web.planIcon))
        .attr('aria-hidden', 'true')
        .children(icon(h, { icon: Calendar, size: 20 })),
      h.div
        .class(css(web.planMeta))
        .children(
          h.p.class(css(web.planName)).children('Fernhill Practice, yearly'),
          h.p.class(css(web.planNote)).children('6 practitioner seats, renews Nov 11, 2027'),
        ),
      h.p
        .class(css(web.planAmount))
        .children(BlockCheckoutSummaryData.usd(BlockCheckoutSummaryData.SUBTOTAL)),
    );

    if (model.paid) {
      return h.div.class(css(web.receiptRoot), h.props.className).children(
        h.div
          .class(css(web.receiptHead))
          .attr('role', 'status')
          .children(
            h.div
              .class(css(web.receiptBadge))
              .attr('aria-hidden', 'true')
              .children(icon(h, { icon: CircleCheck, size: 24 })),
            h.h2.class(css(web.receiptTitle)).children('Payment received'),
            h.p
              .class(css(web.receiptSub))
              .children(
                `${BlockCheckoutSummaryData.usd(amounts.total)} charged to ${card.name.replace('ending ', '•••• ')}.`,
              ),
          ),
        planLine,
        separator(h),
        h.div
          .class(css(web.rowsListCompact))
          .children(
            row('Subtotal', BlockCheckoutSummaryData.usd(amounts.subtotal)),
            amounts.discount > 0 &&
              row(`Promo ${model.applied}`, `-${BlockCheckoutSummaryData.usd(amounts.discount)}`),
            row('Sales tax, 8.875%', BlockCheckoutSummaryData.usd(amounts.tax)),
          ),
        separator(h),
        h.div
          .class(css(web.totalRow))
          .children(
            h.span.class(css(web.totalLabel)).children('Total paid'),
            h.span.class(css(web.totalValue)).children(BlockCheckoutSummaryData.usd(amounts.total)),
          ),
      );
    }

    const promoFeedback = (() => {
      if (model.applied !== null && appliedPromo !== undefined) {
        return h.div
          .class(css(web.promoStatus))
          .attr('role', 'status')
          .children(
            h.span
              .class(css(web.promoStatusText))
              .children(
                icon(h, { icon: Check, size: 14 }),
                `${model.applied} applied, ${appliedPromo.label}.`,
              ),
            button(h, { variant: 'link', className: css(web.promoRemove) })
              .attr('type', 'button')
              .on('click', BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.RemovedCode())
              .children('Remove'),
          );
      }
      if (model.error !== null) {
        return h.p.class(css(web.promoError)).attr('role', 'alert').children(model.error);
      }
      return h.p.class(css(web.promoHint)).children('Try SPRING15 or NEWCLINIC.');
    })();

    const promo = h.div.class(css(web.promoWrap)).children(
      h.form
        .attr('aria-label', 'Apply promo code')
        .class(css(web.promoForm))
        .on('submit', BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.AppliedCode(), {
          preventDefault: true,
        })
        .children(
          input(h, { className: css(web.promoInput) })
            .attr('type', 'text')
            .attr('placeholder', 'Promo code')
            .attr('aria-label', 'Promo code')
            .attr('autocomplete', 'off')
            .attr('aria-invalid', model.error === null ? undefined : 'true')
            .value(model.draft)
            .on('input', ({ value }) =>
              BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.EditedCode({ value }),
            ),
          button(h, { variant: 'secondary', className: css(web.promoApply) })
            .attr('type', 'submit')
            .children('Apply'),
        ),
      promoFeedback,
    );

    return h.div.class(css(web.root), h.props.className).children(
      h.h2.class(css(web.title)).children('Order summary'),
      planLine,
      promo,
      separator(h),
      h.div
        .class(css(web.rowsList))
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
      h.div
        .class(css(web.totalRow))
        .children(
          h.span.class(css(web.totalLabel)).children('Total due today'),
          h.span
            .class(css(web.totalValue))
            .attr('aria-live', 'polite')
            .children(BlockCheckoutSummaryData.usd(amounts.total)),
        ),
      h.div.class(css(web.payWithWrap)).children(
        h.p.class(css(web.payWithLabel)).attr('id', titleId).children('Pay with'),
        radioGroup(h, {
          key: 'checkout-summary-card',
          value: model.card,
          onValueChange: (next) =>
            BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.PickedCard({ card: next }),
          attrs: { 'aria-labelledby': titleId },
          ...(css(web.cardGroup) === undefined ? {} : { className: css(web.cardGroup) }),
          view: (g) =>
            g.root().children(
              BlockCheckoutSummaryData.CARDS.map((c) => {
                const inputId = h.id(`checkout-card-${c.id}`);
                const selected = model.card === c.id;
                const rowCls = css(
                  web.cardRow,
                  selected && web.cardRowSelected,
                  c.expired && web.cardRowDisabled,
                );
                const radioCls = css(web.cardRadio);
                return h.label
                  .key(c.id)
                  .attr('for', inputId)
                  .class(rowCls)
                  .children(
                    icon(h, {
                      icon: CreditCard,
                      size: 18,
                      className: css(c.expired ? web.cardIconMuted : web.cardIcon) ?? '',
                    }),
                    h.span
                      .class(css(web.cardBody))
                      .children(
                        h.span.class(css(web.cardName)).children(c.name),
                        h.span
                          .class(css(c.expired ? web.cardNoteExpired : web.cardNote))
                          .children(c.note),
                      ),
                    g.item(c.id, {
                      id: inputId,
                      disabled: c.expired,
                      ...(radioCls === undefined ? {} : { className: radioCls }),
                    }),
                  );
              }),
            ),
        }),
      ),
      h.div.class(css(web.payActions)).children(
        button(h, { size: 'lg', className: css(web.payButton) })
          .attr('type', 'button')
          .on('click', BlockCheckoutSummaryState.BlockCheckoutSummaryMessage.Paid())
          .children(
            icon(h, { icon: Lock, size: 14 }),
            `Pay ${BlockCheckoutSummaryData.usd(amounts.total)}`,
          ),
        h.p
          .class(css(web.encryptNote))
          .children(
            icon(h, { icon: ShieldCheck, size: 14 }),
            'Payments are encrypted. Fernhill never stores card numbers.',
          ),
      ),
    );
  },
});

/** Order summary with promo code, tax breakdown, saved card picker, and receipt state. */
export function blockCheckoutSummary<M>(h: Html.H<M>, options: BlockCheckoutSummaryOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
