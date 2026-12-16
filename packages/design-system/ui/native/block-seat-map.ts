import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockSeatMapData from '@repo/design-system/ui/block-seat-map-data';
import type { Seat, TierId } from '@repo/design-system/ui/block-seat-map-data';
import type { BlockSeatMapOptions } from '@repo/design-system/ui/block-seat-map-options';
import * as BlockSeatMapState from '@repo/design-system/ui/block-seat-map-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as BlockSeatMapSvg from '@repo/design-system/ui/native/internal/block-seat-map-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Calendar, Clock, Maximize, Minus, Plus, X } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSeatMapState.blockSeatMapSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSeatMapState.blockSeatMapState,
  view: (h, model) => {
    const t = h.reads.theme;
    const chrome = blockChrome(t);
    const picked = new Set(model.picks);
    const taken = new Set(model.taken);
    const left = (tier: TierId) =>
      BlockSeatMapData.SEATS.filter(
        (s) => s.tier === tier && s.base === 'open' && !picked.has(s.id) && !taken.has(s.id),
      ).length;

    const vb = BlockSeatMapData.hallView(model.zoom, model.cx, model.cy);

    const pickAt = (ox: number, oy: number) => {
      const vx = vb.x + (ox / BlockSeatMapSvg.NATIVE_MAP_W) * vb.w;
      const vy = vb.y + (oy / BlockSeatMapSvg.NATIVE_MAP_H) * vb.h;
      let best: Seat | undefined;
      let bestDist = 16;
      for (const s of BlockSeatMapData.SEATS) {
        const d = Math.hypot(s.x - vx, s.y - vy);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      return best === undefined
        ? undefined
        : BlockSeatMapState.BlockSeatMapMessage.ToggledSeat({ id: best.id });
    };

    const zoomBtn = (
      label: string,
      icon: typeof Plus,
      message: typeof BlockSeatMapState.BlockSeatMapMessage.Type,
      disabled = false,
    ) =>
      Pressable(h, {
        ...(disabled ? {} : { onPress: message }),
        props: { pressedStyle: { opacity: 0.7 } },
      })
        .key(label)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled })
        .style({
          width: 32,
          height: 32,
          borderRadius: sp * 1.5,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: t.line,
          backgroundColor: t.surface,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : 1,
        })
        .children(uiIcon(h, { icon, size: 16, color: t.fg }));

    let rawSubtotal = 0;
    for (const id of model.picks) {
      const s = BlockSeatMapData.SEAT_BY_ID.get(id);
      if (s !== undefined) {
        rawSubtotal += BlockSeatMapData.tierOf(s.tier).price;
      }
    }
    const subtotal = BlockSeatMapData.cents(rawSubtotal);
    const fee = BlockSeatMapData.cents(model.picks.length * BlockSeatMapData.FEE);
    const remaining = model.remainingMs;

    return h.view.style(chrome.card.view).children(
      h.view.style({ ...chrome.header.view, justifyContent: 'flex-start', gap: sp * 3 }).children(
        h.view
          .prop('accessible', false)
          .style({
            width: 44,
            height: 44,
            borderRadius: sp * 2.5,
            backgroundColor: t.infoTint,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(uiIcon(h, { icon: Calendar, size: 20, color: t.infoFg })),
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.style(chrome.title.text).children('Steady hands: a suturing workshop'),
            h.text
              .style(chrome.subtitle.text)
              .children('Sat Nov 21, 10:00 am, Calder Lecture Theatre, Whitby'),
          ),
      ),
      h.view
        .prop('accessibilityRole', 'toolbar')
        .prop('accessibilityLabel', 'Price tiers')
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: sp * 2,
          paddingHorizontal: sp * 5,
          paddingVertical: sp * 3,
        })
        .children(
          BlockSeatMapData.TIERS.map((tier) => {
            const on = model.tier === tier.id;
            return Pressable(h, {
              onPress: BlockSeatMapState.BlockSeatMapMessage.PickedTier({ tier: tier.id }),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(tier.id)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop(
                'accessibilityLabel',
                `${tier.name} ${BlockSeatMapData.usd0(tier.price)} ${left(tier.id)} left`,
              )
              .prop('accessibilityState', { selected: on })
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: sp * 1.5,
                paddingHorizontal: sp * 3,
                paddingVertical: sp * 1.5,
                borderRadius: sp * 1.6,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: t.line,
                backgroundColor: on ? t.press : 'transparent',
              })
              .children(
                h.view.style({
                  width: 10,
                  height: 10,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: tier.color,
                }),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '600',
                    color: t.fg,
                  })
                  .children(tier.name),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: t.fg,
                  })
                  .children(BlockSeatMapData.usd0(tier.price)),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: t.fgMuted,
                  })
                  .children(`${left(tier.id)} left`),
              );
          }),
        ),
      h.view.style({ ...chrome.divider.view, padding: sp * 4, gap: sp * 3 }).children(
        h.view
          .style({
            position: 'relative',
            overflow: 'hidden',
            borderRadius: sp * 2.5,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: t.line,
            alignItems: 'center',
          })
          .children(
            Pan(h, {
              element: h.view
                .style({
                  width: BlockSeatMapSvg.NATIVE_MAP_W,
                  height: BlockSeatMapSvg.NATIVE_MAP_H,
                })
                .on('pointerDown', ({ offsetX, offsetY }) => pickAt(offsetX, offsetY)),
              props: { threshold: 6 },
              onMove: (g) =>
                BlockSeatMapState.BlockSeatMapMessage.PannedTo({
                  cx: model.cx - (g.dx / BlockSeatMapSvg.NATIVE_MAP_W) * vb.w,
                  cy: model.cy - (g.dy / BlockSeatMapSvg.NATIVE_MAP_H) * vb.h,
                }),
            }).children(BlockSeatMapSvg.renderNativeSeatMapSvg(t, model)),
            h.view.style({ position: 'absolute', right: sp * 2, bottom: sp * 2, gap: sp }).children(
              zoomBtn(
                'Zoom in',
                Plus,
                BlockSeatMapState.BlockSeatMapMessage.Zoomed({
                  factor: BlockSeatMapData.ZOOM_STEP,
                }),
                model.zoom >= BlockSeatMapData.MAX_ZOOM - 0.001,
              ),
              zoomBtn(
                'Zoom out',
                Minus,
                BlockSeatMapState.BlockSeatMapMessage.Zoomed({
                  factor: 1 / BlockSeatMapData.ZOOM_STEP,
                }),
                model.zoom <= 1.001,
              ),
              zoomBtn(
                'Show the whole hall',
                Maximize,
                BlockSeatMapState.BlockSeatMapMessage.ResetView(),
              ),
            ),
          ),
      ),
      h.view.style({ ...chrome.divider.view, padding: sp * 4, gap: sp * 3 }).children(
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: t.fg,
              })
              .children(`Your seats ${model.picks.length} of ${BlockSeatMapData.MAX_SEATS}`),
            remaining !== 0 &&
              h.view
                .key('hold-timer')
                .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5 })
                .children(
                  uiIcon(h, { icon: Clock, size: 16, color: t.fgMuted }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      color: t.fgMuted,
                    })
                    .children(`Held for ${BlockSeatMapData.formatMinutes(remaining)}`),
                ),
          ),
        model.picks.length === 0
          ? h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: t.fgMuted,
              })
              .children(
                'Choose up to six seats on the map. We hold them for ten minutes while you book.',
              )
          : h.view.children(
              model.picks.flatMap((id, i) => {
                const s = BlockSeatMapData.SEAT_BY_ID.get(id);
                if (s === undefined) {
                  return [];
                }
                const tier = BlockSeatMapData.tierOf(s.tier);
                return [
                  h.view
                    .key(id)
                    .style({
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: sp * 2.5,
                      ...(i > 0 ? chrome.divider.view : {}),
                    })
                    .children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: sp * 3.5,
                          color: t.fg,
                          flex: 1,
                        })
                        .children(`${BlockSeatMapData.seatName(s)}, ${tier.name}`),
                      h.view
                        .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                        .children(
                          h.text
                            .style({
                              fontFamily: NativeTokens.nativeMetrics.fontFamily,
                              fontSize: sp * 3.5,
                              color: t.fg,
                            })
                            .children(BlockSeatMapData.usd(tier.price)),
                          Pressable(h, {
                            onPress: BlockSeatMapState.BlockSeatMapMessage.RemovedSeat({ id }),
                            props: { pressedStyle: { opacity: 0.7 } },
                          })
                            .prop('accessible', true)
                            .prop('accessibilityRole', 'button')
                            .prop(
                              'accessibilityLabel',
                              `Remove ${BlockSeatMapData.seatName(s).toLowerCase()}`,
                            )
                            .style({
                              width: 24,
                              height: 24,
                              alignItems: 'center',
                              justifyContent: 'center',
                            })
                            .children(uiIcon(h, { icon: X, size: 14, color: t.fgMuted })),
                        ),
                    ),
                ];
              }),
            ),
        h.view.style({ gap: sp }).children(
          h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: t.fgMuted,
              })
              .children(`Booking fee, ${BlockSeatMapData.usd(BlockSeatMapData.FEE)} a seat`),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: t.fgMuted,
              })
              .children(rollingNumber(h, { key: 'seat-map-fee', text: BlockSeatMapData.usd(fee) })),
          ),
          h.view
            .style({
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'baseline',
            })
            .children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: '500',
                  color: t.fg,
                })
                .children('Total'),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: '600',
                  color: t.fg,
                })
                .children(
                  rollingNumber(h, {
                    key: 'seat-map-total',
                    text: BlockSeatMapData.usd(BlockSeatMapData.cents(subtotal + fee)),
                  }),
                ),
            ),
        ),
        model.status !== '' &&
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: t.fgMuted,
            })
            .children(model.status),
        button(h, {
          disabled: model.picks.length === 0,
          label:
            model.picks.length === 0
              ? 'Choose a seat to book'
              : `Book ${BlockSeatMapData.plural(model.picks.length, 'seat')}`,
          onPress: BlockSeatMapState.BlockSeatMapMessage.Booked(),
        }),
      ),
    );
  },
});

export function blockSeatMap<M>(h: ThemedH<M>, options: BlockSeatMapOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
