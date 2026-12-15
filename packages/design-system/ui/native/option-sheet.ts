import { Modal, Pressable } from '@effect/ui-native/kit';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeList from '@repo/design-system/ui/native/list';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function trailingLabel<M>(
  h: ThemedH<M>,
  item: { readonly selected?: boolean; readonly shortcut?: string },
) {
  const colors = h.reads.theme;
  if (item.selected) {
    return h.text.style({ color: colors.accent, fontWeight: '600' }).children('✓');
  }
  if (item.shortcut) {
    return h.text
      .style({
        color: colors.fgMuted,
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: NativeTokens.nativeMetrics.textCaption,
      })
      .children(item.shortcut);
  }
  return false;
}

/** Modal action sheet shared by native Select and Menu, with an explicit iOS-accessible Cancel action. */
/** An option's label color: disabled, destructive, or the plain one. */
const optionColor = (item: { readonly disabled?: boolean; readonly destructive?: boolean }) => {
  if (item.disabled === true) {
    return 'disabledFg' as const;
  }
  return item.destructive === true ? ('danger' as const) : ('fg' as const);
};

export function optionSheet<M>(
  h: ThemedH<M>,
  options: {
    readonly onClose: M;
    readonly role: 'button' | 'menuitem';
    readonly items: ReadonlyArray<{
      readonly value: string;
      readonly label: string;
      readonly shortcut?: string;
      readonly disabled?: boolean;
      readonly destructive?: boolean;
      readonly selected?: boolean;
    }>;
    readonly onSelect: (value: string) => M;
  },
) {
  const colors = h.reads.theme;
  return Modal(h, {
    onRequestClose: options.onClose,
    animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
    transparent: true,
  }).children(
    h.view.style({ flex: 1 }).children(
      Pressable(h, { onPress: options.onClose }).prop('accessible', false).style({
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        backgroundColor: colors.scrim,
      }),
      h.view
        .prop('pointerEvents', 'box-none')
        .style({
          flex: 1,
          justifyContent: 'center',
          gap: NativeTokens.nativeMetrics.spacing * 2,
          padding: NativeTokens.nativeMetrics.spacing * 4,
        })
        .children(
          NativeList.list(h)
            .style({ backgroundColor: colors.surfaceRaised })
            .children(
              ...options.items.map((item) =>
                Pressable(h, {
                  onPress: options.onSelect(item.value),
                  props: {
                    disabled: item.disabled,
                    pressedStyle: { backgroundColor: colors.press },
                  },
                })
                  .key(item.value)
                  .prop('accessible', true)
                  .prop('accessibilityRole', options.role)
                  .prop('accessibilityLabel', item.label)
                  .style({
                    minHeight: NativeTokens.nativeMetrics.controlHeight,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: NativeTokens.nativeMetrics.spacing * 4,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.line,
                  })
                  .children(
                    h.text
                      .style({
                        // A disabled option: the disabled label, never opacity.
                        color: colors[optionColor(item)],
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: NativeTokens.nativeMetrics.textLabel,
                        fontWeight: '500',
                      })
                      .children(item.label),
                    trailingLabel(h, item),
                  ),
              ),
            ),
          button(h, { label: 'Cancel', onPress: options.onClose }),
        ),
    ),
  );
}
