import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockLayoutMorphData from '@repo/design-system/ui/block-layout-morph-data';
import type { BlockLayoutMorphOptions } from '@repo/design-system/ui/block-layout-morph-options';
import * as BlockLayoutMorphState from '@repo/design-system/ui/block-layout-morph-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockLayoutMorphArt from '@repo/design-system/ui/native/internal/block-layout-morph-art';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, X } from 'lucide';

const Control = Native.component({
  ...BlockLayoutMorphState.blockLayoutMorphSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockLayoutMorphState.blockLayoutMorphState,
  init: () => ({ ...BlockLayoutMorphState.blockLayoutMorphState.init(), width: 320 }),
  view: (h: ThemedH<typeof BlockLayoutMorphState.BlockLayoutMorphMessage.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const layout = BlockLayoutMorphData.morphLayoutOf(model.layout, model.width, model.active);
    const list = model.layout === 'list';
    const isOpen = model.open >= 0;
    const openRoom = isOpen ? BlockLayoutMorphData.MORPH_ROOMS[model.open] : undefined;
    const requested = openRoom !== undefined && model.requested.includes(model.open);

    const radios = BlockLayoutMorphData.MORPH_LAYOUTS.map((l) => {
      const selected = model.layout === l.id;
      return Pressable(h, {
        onPress: BlockLayoutMorphState.BlockLayoutMorphMessage.Picked({ layout: l.id }),
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .key(l.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'radio')
        .prop('accessibilityLabel', l.label)
        .prop('accessibilityState', { checked: selected })
        .style({
          height: 34,
          paddingHorizontal: 14,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? theme.surface : 'transparent',
          ...(selected ? { borderWidth: 1, borderStyle: 'solid', borderColor: theme.line } : {}),
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 13,
              fontWeight: '500',
              color: selected ? theme.fg : theme.fgMuted,
            })
            .children(l.label),
        );
    });

    const cards = BlockLayoutMorphData.MORPH_ROOMS.map((room, i) => {
      const pose = layout.poses[i];
      if (pose === undefined) {
        return null;
      }
      return Pressable(h, {
        onPress: BlockLayoutMorphState.BlockLayoutMorphMessage.Opened({ index: i }),
        props: { pressedStyle: { opacity: 0.88 } },
      })
        .key(`room-${i}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop(
          'accessibilityLabel',
          `${room.name}, ${room.building}, ${BlockLayoutMorphData.morphPriceLine(room)}`,
        )
        .style({
          position: 'absolute',
          left: pose.x,
          top: pose.y,
          width: pose.w,
          height: pose.h,
          opacity: model.open === i ? 0 : pose.opacity,
          zIndex: pose.layer,
          borderRadius: list ? 8 : 12,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          backgroundColor: theme.surface,
          overflow: 'hidden',
          transform: [{ scale: pose.scale }, { rotate: `${pose.rotate}deg` }],
        })
        .children(BlockLayoutMorphArt.morphNativeCardFace(h, room, theme, list));
    });

    const dialog =
      openRoom === undefined
        ? null
        : h.view
            .key('dialog')
            .prop('role', 'dialog')
            .style({
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              minHeight: 380,
              zIndex: 50,
              borderRadius: 12,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.surface,
              overflow: 'hidden',
            })
            .children(
              h.view.style({ height: 150, overflow: 'hidden' }).children(
                openRoom.art === 'price'
                  ? h.view
                      .style({
                        flex: 1,
                        justifyContent: 'flex-end',
                        padding: 16,
                        backgroundColor: nativeColor(
                          BlockColors.withAlpha(BlockColors.hueColors[openRoom.hue].fill, 0.15),
                        ),
                      })
                      .children(
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: 40,
                            fontWeight: '600',
                            color: nativeColor(BlockColors.hueColors[openRoom.hue].ink),
                          })
                          .children(`$${openRoom.price}`),
                      )
                  : BlockLayoutMorphArt.morphNativePicture(openRoom, theme, 320, 150),
              ),
              h.view.style({ padding: 16, gap: 10 }).children(
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                  })
                  .children(
                    h.view.style({ flex: 1 }).children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 18,
                          fontWeight: '600',
                          color: theme.fg,
                        })
                        .children(openRoom.name),
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 14,
                          color: theme.fgMuted,
                        })
                        .children(openRoom.building),
                    ),
                    Pressable(h, {
                      onPress: BlockLayoutMorphState.BlockLayoutMorphMessage.Closed(),
                      props: { pressedStyle: { opacity: 0.7 } },
                    })
                      .key('close-dialog')
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', 'Close')
                      .style({ ...chrome.button.view, ...chrome.ghost.view, width: 36, height: 36 })
                      .children(icon(h, { icon: X, size: 16, color: theme.fg })),
                  ),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fg,
                  })
                  .children(openRoom.blurb),
                h.view.style({ flexDirection: 'row', gap: 16 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 13,
                      color: theme.fgMuted,
                    })
                    .children(`Price: ${BlockLayoutMorphData.morphPriceLine(openRoom)}`),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 13,
                      color: theme.fgMuted,
                    })
                    .children(`Seats: ${openRoom.seats}`),
                ),
                Pressable(h, {
                  onPress: BlockLayoutMorphState.BlockLayoutMorphMessage.Requested({
                    index: model.open,
                  }),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .key('request-room')
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop(
                    'accessibilityLabel',
                    requested ? 'Requested for tomorrow' : 'Request this room',
                  )
                  .prop('accessibilityState', { selected: requested })
                  .style({
                    ...chrome.button.view,
                    ...chrome.h9.view,
                    ...(requested ? chrome.secondary.view : chrome.primary.view),
                    marginTop: 4,
                  })
                  .children(
                    requested && icon(h, { icon: Check, size: 16, color: theme.secondaryFg }),
                    h.text
                      .style({
                        ...chrome.button.text,
                        ...(requested ? chrome.secondary.text : chrome.primary.text),
                      })
                      .children(requested ? 'Requested for tomorrow' : 'Request this room'),
                  ),
              ),
            );

    return h.view.style(chrome.card.view).children(
      h.view.style({ padding: 16, gap: 10 }).children(
        h.text
          .prop('accessibilityRole', 'header')
          .style(chrome.title.text)
          .children('Rooms to book by the hour'),
        h.text
          .style(chrome.subtitle.text)
          .children(
            'Twelve rooms across five Fernhill buildings. Pick a layout to see them another way.',
          ),
        h.view
          .prop('role', 'radiogroup')
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 4,
            borderRadius: 16,
            backgroundColor: theme.press,
            padding: 4,
          })
          .children(...radios),
      ),
      h.view
        .style({ paddingHorizontal: 16, paddingBottom: 16 })
        .on('layout', (e) =>
          e.layout.width > 0
            ? BlockLayoutMorphState.BlockLayoutMorphMessage.Measured({ width: e.layout.width })
            : undefined,
        )
        .children(
          h.view
            .style({
              position: 'relative',
              width: '100%',
              height: isOpen ? Math.max(layout.height, 400) : layout.height,
              overflow: 'hidden',
            })
            .children(...cards, dialog),
        ),
    );
  },
});

export function blockLayoutMorph<M>(h: ThemedH<M>, options: BlockLayoutMorphOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
