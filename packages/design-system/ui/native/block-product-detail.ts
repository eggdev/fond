import * as Native from '@effect/ui-native/Native';
import * as BlockProductDetailData from '@repo/design-system/ui/block-product-detail-data';
import type { BlockProductDetailOptions } from '@repo/design-system/ui/block-product-detail-options';
import * as BlockProductDetailState from '@repo/design-system/ui/block-product-detail-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as BlockProductDetailArt from '@repo/design-system/ui/native/internal/block-product-detail-art';
import * as BlockProductDetailViews from '@repo/design-system/ui/native/internal/block-product-detail-views';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronRight, Heart, Minus, Plus, ShoppingBag } from 'lucide';

const Control = Native.component({
  ...BlockProductDetailState.blockProductDetailSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockProductDetailState.blockProductDetailState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const size = BlockProductDetailData.detailSizeOf(model.size);
    const total = size.price * model.quantity;
    const flashing = model.token !== 0;
    const { finishPicker, sizePicker } = BlockProductDetailViews.nativePickers(h, theme, model);
    const { promisesEl, reviewsEl, accordionEl } = BlockProductDetailViews.nativePromisesAndReviews(
      h,
      theme,
    );

    const quantity = h.view
      .key('quantity')
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Quantity')
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        gap: sp,
        height: sp * 10,
        borderRadius: NativeTokens.nativeMetrics.radiusPill,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        paddingHorizontal: sp,
      })
      .children(
        button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          disabled: model.quantity <= 1,
          onPress: BlockProductDetailState.BlockProductDetailMessage.ChangedQuantity({ by: -1 }),
        })
          .key('less')
          .prop('accessibilityLabel', 'One fewer')
          .children(icon(h, { icon: Minus, size: 16, color: theme.fg })),
        h.text
          .style({
            width: sp * 6,
            textAlign: 'center',
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: NativeTokens.nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children(
            rollingNumber(h, {
              key: 'product-detail-quantity',
              text: String(model.quantity),
            }),
          ),
        button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          disabled: model.quantity >= BlockProductDetailData.DETAIL_MAX_QTY,
          onPress: BlockProductDetailState.BlockProductDetailMessage.ChangedQuantity({ by: 1 }),
        })
          .key('more')
          .prop('accessibilityLabel', 'One more')
          .children(icon(h, { icon: Plus, size: 16, color: theme.fg })),
      );

    const addToBag = h.view.style({ flex: 1 }).children(
      button(h, {
        variant: 'primary',
        onPress: BlockProductDetailState.BlockProductDetailMessage.AddedToBag(),
      })
        .key('add')
        .prop(
          'accessibilityLabel',
          flashing ? 'Added to bag' : `Add to bag, ${BlockProductDetailData.detailUsd0(total)}`,
        )
        .children(
          flashing && icon(h, { icon: Check, size: 16, color: theme.onAccent }),
          flashing ? ' Added to bag' : `Add to bag, ${BlockProductDetailData.detailUsd0(total)}`,
        ),
    );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', BlockProductDetailData.DETAIL_TITLE)
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: sp }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  color: theme.fgMuted,
                })
                .children('Clinic shop'),
              icon(h, { icon: ChevronRight, size: 14, color: theme.fgMuted }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  color: theme.fg,
                })
                .children(BlockProductDetailData.DETAIL_TITLE),
            ),
            button(h, { variant: 'ghost', size: 'sm' })
              .prop(
                'accessibilityLabel',
                `Bag, ${BlockProductDetailData.detailPlural(model.bag, 'item')}`,
              )
              .children(
                icon(h, { icon: ShoppingBag, size: 16, color: theme.fg }),
                rollingNumber(h, { key: 'product-detail-bag', text: String(model.bag) }),
              ),
          ),
        h.view.style({ flexDirection: 'column', gap: sp * 6, padding: sp * 5 }).children(
          BlockProductDetailViews.nativeGallery(h, theme, model),
          h.view.style({ flexDirection: 'column', gap: sp * 5 }).children(
            h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: sp * 3,
                })
                .children(
                  h.text
                    .style({
                      flex: 1,
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textTitle,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(BlockProductDetailData.DETAIL_TITLE),
                  button(h, {
                    variant: 'outline',
                    size: 'icon',
                    onPress: BlockProductDetailState.BlockProductDetailMessage.ToggledFavourite(),
                  })
                    .prop('accessibilityLabel', 'Save to favourites')
                    .children(
                      icon(h, {
                        icon: Heart,
                        size: 16,
                        color: model.favourite ? theme.accent : theme.fg,
                      }),
                    ),
                ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: NativeTokens.nativeMetrics.textTitle,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(
                    rollingNumber(h, {
                      key: 'product-detail-price',
                      text: BlockProductDetailData.detailUsd0(size.price),
                    }),
                  ),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  BlockProductDetailArt.starsNative(h, {
                    key: 'product-detail-stars',
                    value: BlockProductDetailData.DETAIL_RATING,
                  }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textLabel,
                      color: theme.fgMuted,
                    })
                    .children(
                      `${BlockProductDetailData.DETAIL_RATING} (${BlockProductDetailData.DETAIL_REVIEW_TOTAL})`,
                    ),
                ),
              ),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  color: theme.fgMuted,
                })
                .children(
                  'A low, steady stool for treatment rooms. The seat rises and sinks with one lever, and the castors roll quietly on clinic floors.',
                ),
            ),
            finishPicker,
            sizePicker,
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
              .children(quantity, addToBag),
            promisesEl,
            reviewsEl,
            accordionEl,
          ),
        ),
      );
  },
});

export function blockProductDetail<M>(h: ThemedH<M>, options: BlockProductDetailOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
