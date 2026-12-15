import * as Native from '@effect/ui-native/Native';
import * as BlockProductListingData from '@repo/design-system/ui/block-product-listing-data';
import type { BlockProductListingOptions } from '@repo/design-system/ui/block-product-listing-options';
import * as BlockProductListingState from '@repo/design-system/ui/block-product-listing-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as BlockProductListingViews from '@repo/design-system/ui/native/internal/block-product-listing-views';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Funnel, ShoppingBag } from 'lucide';

const Control = Native.component({
  ...BlockProductListingState.blockProductListingSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockProductListingState.blockProductListingState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { shown, dirty, sortLabel } = BlockProductListingState.blockProductListingView(model);

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Staff uniforms')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textTitle,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children('Staff uniforms'),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  color: theme.fgMuted,
                })
                .children(
                  rollingNumber(h, { key: 'product-listing-count', text: String(shown.length) }),
                  shown.length === 1 ? ' item' : ' items',
                ),
            ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              button(h, {
                variant: 'outline',
                size: 'sm',
                onPress: BlockProductListingState.BlockProductListingMessage.ToggledFilterPanel(),
              })
                .prop('accessibilityLabel', 'Filters')
                .children(icon(h, { icon: Funnel, size: 16, color: theme.fg }), 'Filters'),
              dropdownMenu(h, {
                key: 'product-listing-sort',
                trigger: { label: sortLabel, variant: 'outline' },
                nodes: [
                  MenuNodes.menuRadioGroup(
                    {
                      value: model.sort,
                      onValueChange: (sort) =>
                        BlockProductListingState.BlockProductListingMessage.Sorted({ sort }),
                    },
                    ...BlockProductListingData.PRODUCT_SORTS.map((s) =>
                      MenuNodes.menuRadioItem({ value: s.value }, s.label),
                    ),
                  ),
                ],
              }),
              button(h, { variant: 'ghost', size: 'sm' })
                .prop(
                  'accessibilityLabel',
                  `Bag, ${BlockProductListingData.plural(model.bag, 'item')}`,
                )
                .children(
                  icon(h, { icon: ShoppingBag, size: 16, color: theme.fg }),
                  rollingNumber(h, { key: 'product-listing-bag', text: String(model.bag) }),
                ),
            ),
          ),
        model.panel && BlockProductListingViews.nativeFilterPanel(h, theme, model, dirty),
        shown.length === 0
          ? h.view
              .style({
                flexDirection: 'column',
                alignItems: 'center',
                gap: sp * 3,
                paddingVertical: sp * 12,
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: NativeTokens.nativeMetrics.textLabel,
                    color: theme.fgMuted,
                  })
                  .children('Nothing matches these filters.'),
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  disabled: !dirty,
                  onPress: BlockProductListingState.BlockProductListingMessage.ClearedFilters(),
                })
                  .prop('accessibilityLabel', 'Clear filters')
                  .children('Clear filters'),
              )
          : h.view
              .style({ flexDirection: 'column', gap: sp * 6, padding: sp * 5 })
              .children(
                shown.map((product) =>
                  BlockProductListingViews.nativeProductCard(h, theme, product, model),
                ),
              ),
      );
  },
});

export function blockProductListing<M>(h: ThemedH<M>, options: BlockProductListingOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
