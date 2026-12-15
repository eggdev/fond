import { Pressable } from '@effect/ui-native/kit';
import { optionSheet } from '@repo/design-system/ui/native/option-sheet';
import { menu as menuStyles } from '@repo/design-system/ui/native/styles/menu';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { MenuOptions } from '@repo/design-system/ui/options';

export function menu<M>(h: ThemedH<M>, options: MenuOptions<M>) {
  const styles = menuStyles(h.reads.theme);
  return h.view.style(styles.root.view).children(
    Pressable(h, {
      onPress: options.onOpenChange(!options.open),
      props: { disabled: options.disabled },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', options.label)
      .style({ ...styles.trigger.view, ...(options.disabled && styles.trigger.disabled) })
      .children(
        h.text
          .style({
            ...styles.trigger.text,
            ...(options.disabled && { color: h.reads.theme.disabledFg }),
          })
          .children(options.label),
      ),
    options.open &&
      optionSheet(h, {
        onClose: options.onOpenChange(false),
        role: 'menuitem',
        items: options.items,
        onSelect: options.onSelect,
      }),
  );
}
