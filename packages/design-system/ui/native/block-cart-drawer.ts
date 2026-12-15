import * as Native from '@effect/ui-native/Native';
import * as BlockCartDrawerData from '@repo/design-system/ui/block-cart-drawer-data';
import type { Supply } from '@repo/design-system/ui/block-cart-drawer-data';
import type { BlockCartDrawerOptions } from '@repo/design-system/ui/block-cart-drawer-options';
import * as BlockCartDrawerState from '@repo/design-system/ui/block-cart-drawer-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockCartDrawerParts from '@repo/design-system/ui/native/internal/block-cart-drawer-parts';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, ShoppingBag, X } from 'lucide';

const tabular = { fontVariant: ['tabular-nums'] } as const;

const Control = Native.component({
  ...BlockCartDrawerState.blockCartDrawerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCartDrawerState.blockCartDrawerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const st = BlockCartDrawerParts.cartStyles(theme);
    const kit = agentKit(theme);
    const { count } = BlockCartDrawerState.blockCartDrawerView(model);
    const sky = nativeColor(BlockCartDrawerData.SKY_COLOR);

    const productCard = (s: Supply) =>
      h.view
        .key(s.id)
        .style(st.productCard.view)
        .children(
          h.view
            .prop('accessibilityElementsHidden', true)
            .style(st.artTile.view)
            .children(BlockCartDrawerParts.kitArtNative(h, s.kind, 110, 82)),
          h.view
            .style(st.productMeta.view)
            .children(
              h.text.style(st.productName.text).children(s.name),
              h.text.style(st.productNote.text).children(s.note),
            ),
          h.view.style({ ...st.productFoot.view, flexWrap: 'wrap' }).children(
            h.text
              .style({ ...st.productPrice.text, ...tabular })
              .children(BlockCartDrawerData.usd0(s.price)),
            AgentKit.textButton(h, {
              label: `Add to cart, ${s.name}`,
              text: 'Add to cart',
              variant: 'outline',
              icon: Plus,
              onPress: BlockCartDrawerState.BlockCartDrawerMessage.AddedItem({ id: s.id }),
            }),
          ),
        );

    return h.view.style(st.root.view).children(
      h.view.style(st.inner.view).children(
        h.view.style(st.header.view).children(
          h.view
            .style(st.headerLead.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(st.title.text)
                .children('Front desk shop'),
              h.text
                .style(st.subtitle.text)
                .children('Kit that makes check-in faster at your clinic.'),
            ),
          NativeSheet.sheet(h, {
            key: 'cart-drawer-sheet',
            open: model.open,
            onOpenChange: (open) => BlockCartDrawerState.BlockCartDrawerMessage.SetOpen({ open }),
            view: (s) =>
              h.view.children(
                s
                  .trigger()
                  .prop('accessibilityLabel', `Cart, ${BlockCartDrawerData.plural(count, 'item')}`)
                  .style({
                    ...chrome.button.view,
                    ...chrome.outline.view,
                    ...chrome.h9.view,
                    ...st.trigger.view,
                  })
                  .children(
                    icon(h, { icon: ShoppingBag, size: 16, color: theme.fg }),
                    h.text.style(st.triggerLabel.text).children('Cart'),
                    h.view
                      .style({
                        ...st.countPill.view,
                        backgroundColor: nativeColor(BlockCartDrawerData.SKY_SOFT),
                      })
                      .children(
                        h.text
                          .style({ ...st.countPill.text, ...tabular, color: sky })
                          .children(rollingNumber(h, { key: 'cart-count', text: String(count) })),
                      ),
                  ),
                s.content({ side: 'right', showCloseButton: false })?.children(
                  h.view.style(st.sheetHead.view).children(
                    s.title({}).children('Your cart'),
                    s
                      .close()
                      .prop('accessibilityLabel', 'Close the cart')
                      .style({ ...chrome.button.view, ...kit.sq8.view })
                      .children(icon(h, { icon: X, size: 16, color: theme.fg })),
                  ),
                  BlockCartDrawerParts.cartDrawerBody(h, model),
                ),
              ),
          }),
        ),
        h.view.style(st.productsGrid.view).children(BlockCartDrawerData.SUPPLIES.map(productCard)),
      ),
    );
  },
});

/** Front desk shop with slide-over cart drawer, quantities, promo code, and checkout. */
export function blockCartDrawer<M>(h: ThemedH<M>, options: BlockCartDrawerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
