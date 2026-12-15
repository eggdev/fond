import * as BlockCartDrawerData from '@repo/design-system/ui/block-cart-drawer-data';
import type { Supply } from '@repo/design-system/ui/block-cart-drawer-data';
import type { BlockCartDrawerOptions } from '@repo/design-system/ui/block-cart-drawer-options';
import * as BlockCartDrawerState from '@repo/design-system/ui/block-cart-drawer-state';
import { blockCartDrawer as styles } from '@repo/design-system/ui/styles/block-cart-drawer';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { cartButton } from '@repo/design-system/ui/web/internal/block-cart-drawer-buttons';
import * as BlockCartDrawerParts from '@repo/design-system/ui/web/internal/block-cart-drawer-parts';
import { blockCartDrawerWeb as web } from '@repo/design-system/ui/web/internal/block-cart-drawer.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as WebSheet from '@repo/design-system/ui/web/sheet';
import { Html } from 'effect/ui/html';
import { Plus, ShoppingBag, X } from 'lucide';

const Control = Html.component(BlockCartDrawerState.blockCartDrawerSpec).make({
  ...BlockCartDrawerState.blockCartDrawerState,
  view: (h, model) => {
    const { count } = BlockCartDrawerState.blockCartDrawerView(model);
    const titleId = h.id('cart-drawer-title');

    const productCard = (s: Supply) =>
      h.article
        .key(s.id)
        .class(AgentKit.css(styles.productCard, web.productCard))
        .children(
          h.div
            .class(AgentKit.css(styles.artTile))
            .children(BlockCartDrawerParts.kitArtSvg(h, s.kind, AgentKit.css(web.artSvg))),
          h.div
            .class(AgentKit.css(styles.productMeta))
            .children(
              h.h3.class(AgentKit.css(styles.productName)).children(s.name),
              h.p.class(AgentKit.css(styles.productNote, web.productNote)).children(s.note),
            ),
          h.div.class(AgentKit.css(styles.productFoot)).children(
            h.span
              .class(AgentKit.css(styles.productPrice, web.tabular))
              .children(BlockCartDrawerData.usd0(s.price)),
            button(h, {
              variant: 'outline',
              size: 'sm',
              accessibleName: `Add to cart, ${s.name}`,
            })
              .style(cartButton.add)
              .attr('type', 'button')
              .on('click', BlockCartDrawerState.BlockCartDrawerMessage.AddedItem({ id: s.id }))
              .children(icon(h, { icon: Plus, size: 16 }), 'Add to cart'),
          ),
        );

    return h.section
      .attr('aria-labelledby', titleId)
      .class(AgentKit.css(styles.root, web.root), h.props.className)
      .children(
        h.div.class(AgentKit.css(styles.inner, web.inner)).children(
          h.header.class(AgentKit.css(styles.header)).children(
            h.div
              .class(AgentKit.css(styles.headerLead))
              .children(
                h.h2
                  .attr('id', titleId)
                  .class(AgentKit.css(styles.title))
                  .children('Front desk shop'),
                h.p
                  .class(AgentKit.css(styles.subtitle))
                  .children('Kit that makes check-in faster at your clinic.'),
              ),
            WebSheet.sheet(h, {
              key: 'cart-drawer-sheet',
              open: model.open,
              onOpenChange: (open) => BlockCartDrawerState.BlockCartDrawerMessage.SetOpen({ open }),
              view: (s) =>
                h.div.style({ display: 'contents' }).children(
                  s.trigger(button(h, { variant: 'outline' }).style(cartButton.trigger)).children(
                    h.span.class(AgentKit.css(styles.triggerInner)).children(
                      icon(h, { icon: ShoppingBag, size: 16 }),
                      'Cart',
                      h.span
                        .class(AgentKit.css(styles.countPill, web.tabular))
                        .style({
                          backgroundColor: BlockCartDrawerData.SKY_SOFT,
                          color: BlockCartDrawerData.SKY_COLOR,
                        })
                        .children(rollingNumber(h, { key: 'cart-count', text: String(count) })),
                    ),
                    h.span
                      .class(AgentKit.css(blockChromeWeb.srOnly))
                      .children(`, ${BlockCartDrawerData.plural(count, 'item')}`),
                  ),
                  s
                    .content({
                      side: 'right',
                      showCloseButton: false,
                    })
                    ?.style(cartButton.panel)
                    .children(
                      h.header.class(AgentKit.css(styles.sheetHead)).children(
                        s.title().style(cartButton.sheetTitle).children('Your cart'),
                        s
                          .close(button(h, { variant: 'ghost', size: 'icon' }))
                          .attr('aria-label', 'Close the cart')
                          .children(icon(h, { icon: X, size: 16 })),
                      ),
                      s
                        .description({ className: AgentKit.css(blockChromeWeb.srOnly) })
                        .children('Review the cart, apply a promo code and check out.'),
                      BlockCartDrawerParts.cartDrawerBody(h, model),
                    ),
                ),
            }),
          ),
          h.div
            .class(AgentKit.css(styles.productsGrid, web.productsGrid))
            .children(BlockCartDrawerData.SUPPLIES.map(productCard)),
          h.p
            .attr('aria-live', 'polite')
            .class(AgentKit.css(blockChromeWeb.srOnly))
            .children(model.status),
        ),
      );
  },
});

/** Front desk shop with slide-over cart drawer, quantities, promo code, and checkout. */
export function blockCartDrawer<M>(h: Html.H<M>, options: BlockCartDrawerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
