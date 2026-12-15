import * as BlockCartDrawerData from '@repo/design-system/ui/block-cart-drawer-data';
import type { CartLine, KitKind } from '@repo/design-system/ui/block-cart-drawer-data';
import type { BlockCartDrawerModel } from '@repo/design-system/ui/block-cart-drawer-state';
import * as BlockCartDrawerState from '@repo/design-system/ui/block-cart-drawer-state';
import { blockCartDrawer as styles } from '@repo/design-system/ui/styles/block-cart-drawer';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { cartButton } from '@repo/design-system/ui/web/internal/block-cart-drawer-buttons';
import { blockCartDrawerWeb as web } from '@repo/design-system/ui/web/internal/block-cart-drawer.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import type { Html } from 'effect/ui/html';
import { CircleCheck, Minus, Plus, Tag, Trash2, Truck, X } from 'lucide';

export function kitArtSvg<M>(h: Html.H<M>, kind: KitKind, cls: string | undefined) {
  const shapes = BlockCartDrawerData.kitShapes(
    kind,
    'var(--surface)',
    'color-mix(in oklch, var(--fg-muted) 30%, transparent)',
  );
  return h.svg
    .attr('aria-hidden', 'true')
    .attr('viewBox', '0 0 120 90')
    .class(cls)
    .children(
      shapes.map((shape, i) =>
        h.path
          .key(`${kind}-${i}`)
          .attr('d', shape.d)
          .attr('fill', shape.fill)
          .attr('stroke', shape.stroke)
          .attr(
            'stroke-width',
            shape.strokeWidth === undefined ? undefined : String(shape.strokeWidth),
          )
          .attr('stroke-linecap', shape.round === true ? 'round' : undefined)
          .attr(
            'fill-opacity',
            shape.fillOpacity === undefined ? undefined : String(shape.fillOpacity),
          )
          .attr('transform', shape.transform),
      ),
    );
}

export function cartDrawerBody(
  h: Html.H<typeof BlockCartDrawerState.BlockCartDrawerMessage.Type>,
  model: BlockCartDrawerModel,
) {
  const { totals, toFree, free } = BlockCartDrawerState.blockCartDrawerView(model);
  if (model.placed) {
    return h.div
      .key('receipt')
      .attr('role', 'status')
      .class(AgentKit.css(styles.receipt))
      .children(
        icon(h, { icon: CircleCheck, size: 40, color: BlockCartDrawerData.GREEN_COLOR }),
        h.p
          .class(AgentKit.css(styles.receiptTitle))
          .children(`Order ${BlockCartDrawerData.ORDER_ID} placed`),
        h.p
          .class(AgentKit.css(styles.receiptSub))
          .children('It ships tomorrow to Harbour Street Clinic. A receipt is on its way.'),
        button(h, { variant: 'outline' })
          .style(cartButton.keep)
          .attr('type', 'button')
          .on('click', BlockCartDrawerState.BlockCartDrawerMessage.KeptShopping())
          .children('Keep shopping'),
      );
  }

  const lineItem = (line: CartLine, index: number) => {
    const s = BlockCartDrawerData.supplyOf(line.id);
    if (s === undefined) {
      return null;
    }
    return h.li
      .key(line.id)
      .class(AgentKit.css(styles.lineRow, index === 0 && styles.lineRowFirst))
      .children(
        h.span
          .class(AgentKit.css(styles.lineThumb))
          .children(kitArtSvg(h, s.kind, AgentKit.css(web.artThumbSvg))),
        h.div.class(AgentKit.css(styles.lineBody)).children(
          h.div.class(AgentKit.css(styles.lineHead)).children(
            h.span.class(AgentKit.css(styles.lineName)).children(s.name),
            rollingNumber(h, {
              key: `line-${s.id}-price`,
              text: BlockCartDrawerData.usd(s.price * line.qty),
              className: AgentKit.css(styles.linePrice),
            }),
          ),
          h.div.class(AgentKit.css(styles.lineControls)).children(
            h.div.class(AgentKit.css(styles.qtyGroup)).children(
              button(h, { variant: 'ghost', size: 'icon-sm' })
                .style(cartButton.qty)
                .key('less')
                .attr('type', 'button')
                .attr('aria-label', `Remove one from quantity of ${s.name.toLowerCase()}`)
                .disabled(line.qty <= 1)
                .on(
                  'click',
                  BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                    id: s.id,
                    qty: line.qty - 1,
                  }),
                )
                .children(icon(h, { icon: Minus, size: 16 })),
              h.div
                .key('qty')
                .attr('role', 'spinbutton')
                .attr('tabindex', '0')
                .attr('aria-label', `Quantity of ${s.name}`)
                .attr('aria-valuenow', String(line.qty))
                .attr('aria-valuemin', '1')
                .attr('aria-valuemax', String(BlockCartDrawerData.MAX_QTY))
                .class(AgentKit.css(styles.qtyVal, web.qtyVal))
                .on('keydown', ({ key }) => {
                  let msg: typeof BlockCartDrawerState.BlockCartDrawerMessage.Type | undefined;
                  if (key === 'ArrowUp' || key === 'ArrowRight') {
                    msg = BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                      id: s.id,
                      qty: line.qty + 1,
                    });
                  } else if (key === 'ArrowDown' || key === 'ArrowLeft') {
                    msg = BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                      id: s.id,
                      qty: line.qty - 1,
                    });
                  } else if (key === 'Home') {
                    msg = BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                      id: s.id,
                      qty: 1,
                    });
                  } else if (key === 'End') {
                    msg = BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                      id: s.id,
                      qty: BlockCartDrawerData.MAX_QTY,
                    });
                  }
                  return msg;
                })
                .children(rollingNumber(h, { key: `line-${s.id}-qty`, text: String(line.qty) })),
              button(h, { variant: 'ghost', size: 'icon-sm' })
                .style(cartButton.qty)
                .key('more')
                .attr('type', 'button')
                .attr('aria-label', `Add one to quantity of ${s.name.toLowerCase()}`)
                .disabled(line.qty >= BlockCartDrawerData.MAX_QTY)
                .on(
                  'click',
                  BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                    id: s.id,
                    qty: line.qty + 1,
                  }),
                )
                .children(icon(h, { icon: Plus, size: 16 })),
            ),
            button(h, { variant: 'ghost', size: 'sm' })
              .style(cartButton.add)
              .attr('type', 'button')
              .attr('aria-label', `Remove ${s.name}`)
              .on('click', BlockCartDrawerState.BlockCartDrawerMessage.RemovedItem({ id: s.id }))
              .children(icon(h, { icon: Trash2, size: 16 }), 'Remove'),
          ),
        ),
      );
  };

  const promoNoteId = h.id('cart-drawer-promo-note');
  const promoCode =
    model.code === ''
      ? h.form
          .key('promo')
          .attr('aria-label', 'Apply promo code')
          .class(AgentKit.css(styles.promoForm))
          .on('submit', BlockCartDrawerState.BlockCartDrawerMessage.AppliedCode(), {
            preventDefault: true,
          })
          .children(
            h.div.class(AgentKit.css(styles.promoRow)).children(
              input(h, { className: AgentKit.css(web.promoInput) })
                .style(cartButton.input)
                .attr('type', 'text')
                .attr('placeholder', 'Promo code')
                .attr('aria-label', 'Promo code')
                .attr('autocomplete', 'off')
                .attr('aria-invalid', model.error === '' ? 'false' : 'true')
                .attr('aria-describedby', promoNoteId)
                .value(model.draft)
                .on('input', ({ value }) =>
                  BlockCartDrawerState.BlockCartDrawerMessage.EditedCode({ value }),
                ),
              button(h, { variant: 'outline' })
                .style(cartButton.apply)
                .attr('type', 'submit')
                .children('Apply'),
            ),
            h.p
              .attr('id', promoNoteId)
              .attr('aria-live', 'polite')
              .class(AgentKit.css(model.error === '' ? styles.promoNote : styles.promoError))
              .children(model.error === '' ? 'Try FERN10.' : model.error),
          )
      : h.div
          .key('chip')
          .class(AgentKit.css(styles.promoChipWrap))
          .children(
            h.span
              .class(AgentKit.css(styles.promoChip))
              .style({
                backgroundColor: BlockCartDrawerData.GREEN_SOFT,
                color: BlockCartDrawerData.GREEN_COLOR,
              })
              .children(
                icon(h, { icon: Tag, size: 14 }),
                model.code,
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', `Remove code ${model.code}`)
                  .class(AgentKit.css(web.promoChipRemove))
                  .on('click', BlockCartDrawerState.BlockCartDrawerMessage.RemovedCode())
                  .children(icon(h, { icon: X, size: 12 })),
              ),
          );

  const row = (label: string, value: string, key: string, green = false) =>
    h.div
      .key(key)
      .class(AgentKit.css(styles.totalLine))
      .children(
        h.dt.class(AgentKit.css(styles.totalTerm)).children(label),
        h.dd
          .class(AgentKit.css(styles.totalDesc))
          .style(green ? { color: BlockCartDrawerData.GREEN_COLOR } : {})
          .children(rollingNumber(h, { key: `row-${key}`, text: value })),
      );

  return h.div
    .key('cart')
    .class(AgentKit.css(styles.cartWrap))
    .children(
      h.div.class(AgentKit.css(styles.cartScroll, web.cartScroll)).children(
        h.div.class(AgentKit.css(styles.deliveryBox)).children(
          h.p
            .class(AgentKit.css(styles.deliveryText))
            .children(
              icon(h, { icon: Truck, size: 16, color: BlockCartDrawerData.GREEN_COLOR }),
              free
                ? 'Delivery is free on this order.'
                : `Add ${BlockCartDrawerData.usd(toFree)} more for free delivery.`,
            ),
          h.span
            .attr('role', 'progressbar')
            .attr('aria-label', 'Progress toward free delivery')
            .attr('aria-valuemin', '0')
            .attr('aria-valuemax', String(BlockCartDrawerData.FREE_DELIVERY_FROM))
            .attr(
              'aria-valuenow',
              String(Math.min(totals.subtotal, BlockCartDrawerData.FREE_DELIVERY_FROM)),
            )
            .class(AgentKit.css(styles.progressTrack))
            .children(
              h.span.class(AgentKit.css(styles.progressFill, web.progressFill)).style({
                backgroundColor: BlockCartDrawerData.GREEN_COLOR,
                transform: `scaleX(${Math.min(1, totals.subtotal / BlockCartDrawerData.FREE_DELIVERY_FROM)})`,
              }),
            ),
        ),
        model.lines.length === 0
          ? h.p.class(AgentKit.css(styles.emptyText)).children('The cart is empty.')
          : h.ul
              .attr('aria-label', 'Products in the cart')
              .class(AgentKit.css(styles.linesList, web.linesList))
              .children(model.lines.map(lineItem)),
      ),
      h.div.class(AgentKit.css(styles.cartFoot)).children(
        promoCode,
        h.dl.class(AgentKit.css(styles.totalsList, web.totalsList)).children(
          row('Subtotal', BlockCartDrawerData.usd(totals.subtotal), 'subtotal'),
          totals.discount > 0 &&
            row(
              BlockCartDrawerData.PROMOS[model.code]?.label ?? 'Discount',
              `-${BlockCartDrawerData.usd(totals.discount)}`,
              'discount',
              true,
            ),
          row(
            'Delivery',
            totals.delivery === 0 ? 'Free' : BlockCartDrawerData.usd(totals.delivery),
            'delivery',
          ),
          h.div
            .key('total')
            .class(AgentKit.css(styles.totalLineFinal))
            .children(
              h.dt.class(AgentKit.css(styles.totalTermBold)).children('Total'),
              h.dd.class(AgentKit.css(styles.totalDesc)).children(
                rollingNumber(h, {
                  key: 'row-total',
                  text: BlockCartDrawerData.usd(totals.total),
                  className: AgentKit.css(styles.totalAmount),
                }),
              ),
            ),
        ),
        button(h, { className: AgentKit.css(model.lines.length === 0 && web.checkoutDisabled) })
          .style(cartButton.checkout)
          .attr('type', 'button')
          .attr('aria-disabled', model.lines.length === 0 ? 'true' : 'false')
          .on('click', BlockCartDrawerState.BlockCartDrawerMessage.CheckedOut())
          .children('Check out'),
        h.p.class(AgentKit.css(styles.cardNote)).children('Pays with Visa ending 4242 on file.'),
      ),
    );
}
