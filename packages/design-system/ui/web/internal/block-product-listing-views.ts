import * as BlockProductListingData from '@repo/design-system/ui/block-product-listing-data';
import type { Product, ToneId } from '@repo/design-system/ui/block-product-listing-data';
import * as BlockProductListingState from '@repo/design-system/ui/block-product-listing-state';
import type { BlockProductListingModel } from '@repo/design-system/ui/block-product-listing-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { garmentArtWeb } from '@repo/design-system/ui/web/internal/block-product-listing-art';
import { blockProductListingWeb as web } from '@repo/design-system/ui/web/internal/block-product-listing.stylex';
import { slider } from '@repo/design-system/ui/web/slider';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Check, Plus } from 'lucide';

export type ListingMessage = typeof BlockProductListingState.BlockProductListingMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function filterPanelWeb(
  h: Html.H<ListingMessage>,
  model: BlockProductListingModel,
  dirty: boolean,
) {
  const swatch = (id: ToneId) => {
    const on = model.tones.includes(id);
    return h.button
      .key(`tone-${id}`)
      .attr('type', 'button')
      .attr('role', 'checkbox')
      .attr('aria-checked', on ? 'true' : 'false')
      .attr('aria-label', BlockProductListingData.TONES[id].name)
      .attr('title', BlockProductListingData.TONES[id].name)
      .class(css(web.swatchBtn, on && web.swatchBtnOn, blockChromeWeb.interactive))
      .on('click', BlockProductListingState.BlockProductListingMessage.ToggledTone({ tone: id }))
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(css(web.swatchCircle))
          .style({ backgroundColor: BlockProductListingData.TONES[id].css }),
      );
  };

  return h.aside
    .attr('id', 'product-listing-filters')
    .attr('aria-label', 'Filters')
    .class(css(web.sidebar, model.panel && web.sidebarOpen))
    .children(
      h.div.class(css(web.sidebarStack)).children(
        h.div.children(
          h.div
            .class(css(web.priceHead))
            .children(
              h.h3
                .attr('id', 'product-listing-price')
                .class(css(web.sectionLabel))
                .children('Price'),
              h.span
                .class(css(web.priceValue, blockChromeWeb.tabular))
                .children(
                  `${BlockProductListingData.usd0(model.lo)} to ${BlockProductListingData.usd0(model.hi)}`,
                ),
            ),
          slider(h, {
            key: 'price',
            value: [model.lo, model.hi],
            min: BlockProductListingData.PRICE_MIN,
            max: BlockProductListingData.PRICE_MAX,
            step: 1,
            minStepsBetweenThumbs: BlockProductListingData.MIN_GAP,
            thumbs: 2,
            onValueChange: ([
              lo = BlockProductListingData.PRICE_MIN,
              hi = BlockProductListingData.PRICE_MAX,
            ]) => BlockProductListingState.BlockProductListingMessage.ChangedPrice({ lo, hi }),
            attrs: { role: 'group', 'aria-labelledby': 'product-listing-price' },
          }),
        ),
        h.fieldset
          .class(css(web.fieldset))
          .children(
            h.legend.class(css(web.legend)).children('Colour'),
            h.div.class(css(web.wrapRow)).children(BlockProductListingData.TONE_ORDER.map(swatch)),
          ),
        h.fieldset.class(css(web.fieldset)).children(
          h.legend.class(css(web.legend)).children('Size'),
          h.div.class(css(web.wrapRow)).children(
            BlockProductListingData.SIZE_ORDER.map((size) =>
              button(h, {
                variant: model.sizes.includes(size) ? 'primary' : 'outline',
                size: 'sm',
                onPress: BlockProductListingState.BlockProductListingMessage.ToggledSize({ size }),
              })
                .key(`size-${size}`)
                .attr('aria-pressed', model.sizes.includes(size) ? 'true' : 'false')
                .children(size),
            ),
          ),
        ),
        h.label
          .attr('for', 'product-listing-stock')
          .class(css(web.stockLabel))
          .children(
            'In stock only',
            switchControl(h, {
              key: 'product-listing-stock',
              id: 'product-listing-stock',
              checked: model.inStock,
              onCheckedChange: (on) =>
                BlockProductListingState.BlockProductListingMessage.ToggledStock({ on }),
            }),
          ),
        button(h, {
          variant: 'outline',
          size: 'sm',
          disabled: !dirty,
          onPress: BlockProductListingState.BlockProductListingMessage.ClearedFilters(),
        }).children('Clear filters'),
      ),
    );
}

export function productCardWeb(
  h: Html.H<ListingMessage>,
  product: Product,
  model: BlockProductListingModel,
) {
  const active: ToneId =
    product.tones.find((t) => model.tones.includes(t)) ?? product.tones[0] ?? 'sage';
  const flashing = model.flashId === product.id;
  const picking = model.quick === product.id;

  const quickAdd = button(h, {
    variant: 'secondary',
    size: 'sm',
    onPress: BlockProductListingState.BlockProductListingMessage.ToggledQuick({ id: product.id }),
  })
    .key('quick')
    .attr('aria-label', flashing ? undefined : `Quick add ${product.name}`)
    .attr('aria-expanded', flashing ? undefined : 'false')
    .children(
      icon(h, { icon: flashing ? Check : Plus, size: 16 }),
      flashing ? `Added size ${model.flashSize}` : 'Quick add',
    );

  const picker = h.div
    .key('picker')
    .attr('role', 'group')
    .attr('aria-label', `Sizes for ${product.name}`)
    .class(css(web.pickerBox))
    .children(
      product.sizes.map((size) =>
        h.button
          .key(`add-${size}`)
          .attr('type', 'button')
          .attr('aria-label', `Add size ${size}`)
          .class(css(web.sizeOption, blockChromeWeb.interactive, blockChromeWeb.hoverFill))
          .on(
            'click',
            BlockProductListingState.BlockProductListingMessage.Added({ id: product.id, size }),
          )
          .children(size),
      ),
    );

  return h.li.key(product.id).children(
    h.article
      .class(css(web.productCard))
      .attr('aria-label', product.name)
      .children(
        h.div
          .key('picture')
          .class(css(web.picture))
          .children(
            garmentArtWeb(h, {
              kind: product.kind,
              tone: BlockProductListingData.TONES[active].css,
              view: 0,
            }),
            product.inStock
              ? h.div
                  .key('actions')
                  .class(css(web.actionsOverlay))
                  .on('keydown', ({ key }: { readonly key: string }) => {
                    let msg: ListingMessage | undefined;
                    if (key === 'Escape' && picking) {
                      msg = BlockProductListingState.BlockProductListingMessage.ClosedQuick({
                        refocus: true,
                      });
                    }
                    return msg;
                  })
                  .children(picking ? picker : quickAdd)
              : h.span.key('soon').class(css(web.soonBadge)).children('Back soon'),
          ),
        h.div
          .class(css(web.cardInfo))
          .children(
            h.div.children(
              h.h3.class(css(web.cardTitle, blockChromeWeb.truncate)).children(product.name),
              h.p.class(css(web.cardFabric, blockChromeWeb.truncate)).children(product.fabric),
            ),
            h.span
              .class(css(web.cardPrice, blockChromeWeb.tabular))
              .children(BlockProductListingData.usd0(product.price)),
          ),
        h.p.class(css(web.dotsRow)).children(
          h.span
            .key('names')
            .class(css(blockChromeWeb.srOnly))
            .children(
              `Colours: ${product.tones.map((t) => BlockProductListingData.TONES[t].name).join(', ')}`,
            ),
          product.tones.map((t) =>
            h.span
              .key(`dot-${t}`)
              .attr('aria-hidden', 'true')
              .class(css(web.toneDot, t === active && web.toneDotActive))
              .style({ backgroundColor: BlockProductListingData.TONES[t].css }),
          ),
        ),
      ),
  );
}
