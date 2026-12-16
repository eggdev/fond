import { Pressable } from '@effect/ui-native/kit';
import * as BlockProductListingData from '@repo/design-system/ui/block-product-listing-data';
import type { Product, ToneId } from '@repo/design-system/ui/block-product-listing-data';
import * as BlockProductListingState from '@repo/design-system/ui/block-product-listing-state';
import type { BlockProductListingModel } from '@repo/design-system/ui/block-product-listing-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { garmentArtNative } from '@repo/design-system/ui/native/internal/block-product-listing-art';
import { slider } from '@repo/design-system/ui/native/slider';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Plus } from 'lucide';

export type ListingMessage = typeof BlockProductListingState.BlockProductListingMessage.Type;

export function nativeFilterPanel(
  h: ThemedH<ListingMessage>,
  theme: NativePalette,
  model: BlockProductListingModel,
  dirty: boolean,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  return h.view
    .style({
      flexDirection: 'column',
      gap: sp * 5,
      padding: sp * 5,
      borderBottomWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Price'),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontVariant: ['tabular-nums'],
                color: theme.fgMuted,
              })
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
        }),
      ),
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: NativeTokens.nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Colour'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
          BlockProductListingData.TONE_ORDER.map((id: ToneId) => {
            const on = model.tones.includes(id);
            return Pressable(h, {
              onPress: BlockProductListingState.BlockProductListingMessage.ToggledTone({
                tone: id,
              }),
            })
              .key(`tone-${id}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'checkbox')
              .prop('accessibilityLabel', BlockProductListingData.TONES[id].name)
              .prop('accessibilityState', { checked: on })
              .style({
                padding: 2,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                borderWidth: on ? 2 : 1,
                borderStyle: 'solid',
                borderColor: on ? theme.fg : theme.line,
              })
              .children(
                h.view.style({
                  width: sp * 7,
                  height: sp * 7,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(BlockProductListingData.TONES[id].css),
                }),
              );
          }),
        ),
      ),
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: NativeTokens.nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Size'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
          BlockProductListingData.SIZE_ORDER.map((size) =>
            button(h, {
              variant: model.sizes.includes(size) ? 'primary' : 'outline',
              size: 'sm',
              onPress: BlockProductListingState.BlockProductListingMessage.ToggledSize({ size }),
            })
              .key(`size-${size}`)
              .prop('accessibilityLabel', `Size ${size}`)
              .children(size),
          ),
        ),
      ),
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textLabel,
              fontWeight: '500',
              color: theme.fg,
            })
            .children('In stock only'),
          switchControl(h, {
            key: 'product-listing-stock',
            label: 'In stock only',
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
      })
        .prop('accessibilityLabel', 'Clear filters')
        .children('Clear filters'),
    );
}

export function nativeProductCard(
  h: ThemedH<ListingMessage>,
  theme: NativePalette,
  product: Product,
  model: BlockProductListingModel,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const active: ToneId =
    product.tones.find((t) => model.tones.includes(t)) ?? product.tones[0] ?? 'sage';
  const flashing = model.flashId === product.id;
  const picking = model.quick === product.id;

  const picker = h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: sp * 2,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      backgroundColor: theme.surface,
      padding: sp,
    })
    .children(
      product.sizes.map((size) =>
        Pressable(h, {
          onPress: BlockProductListingState.BlockProductListingMessage.Added({
            id: product.id,
            size,
          }),
        })
          .key(`add-${size}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Add size ${size}`)
          .style({
            flex: 1,
            height: sp * 8,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 6,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(size),
          ),
      ),
    );

  return h.view
    .key(product.id)
    .style({ flexDirection: 'column', gap: sp * 2.5 })
    .children(
      h.view
        .style({
          position: 'relative',
          overflow: 'hidden',
          borderRadius: sp * 3,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          alignItems: 'center',
        })
        .children(
          garmentArtNative(h, {
            kind: product.kind,
            tone: BlockProductListingData.TONES[active].css,
            view: 0,
          }),
          product.inStock
            ? h.view
                .style({ position: 'absolute', left: sp * 2, right: sp * 2, bottom: sp * 2 })
                .children(
                  picking
                    ? picker
                    : button(h, {
                        variant: 'secondary',
                        size: 'sm',
                        onPress: BlockProductListingState.BlockProductListingMessage.ToggledQuick({
                          id: product.id,
                        }),
                      })
                        .key('quick')
                        .prop('accessibilityLabel', `Quick add ${product.name}`)
                        .children(
                          icon(h, {
                            icon: flashing ? Check : Plus,
                            size: 16,
                            color: theme.secondaryFg,
                          }),
                          flashing ? `Added size ${model.flashSize}` : 'Quick add',
                        ),
                )
            : h.view
                .style({
                  position: 'absolute',
                  left: sp * 2,
                  top: sp * 2,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: theme.surface,
                  paddingHorizontal: sp * 2,
                  paddingVertical: 2,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textCaption,
                      fontWeight: '500',
                      color: theme.fgMuted,
                    })
                    .children('Back soon'),
                ),
        ),
      h.view
        .style({ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' })
        .children(
          h.view.style({ flex: 1, flexDirection: 'column' }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(product.name),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(product.fabric),
          ),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textLabel,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
              color: theme.fg,
            })
            .children(BlockProductListingData.usd0(product.price)),
        ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
        product.tones.map((t) =>
          h.view.key(`dot-${t}`).style({
            width: sp * 3,
            height: sp * 3,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: t === active ? theme.fg : theme.line,
            backgroundColor: nativeColor(BlockProductListingData.TONES[t].css),
          }),
        ),
      ),
    );
}
