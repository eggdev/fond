import { Pressable } from '@effect/ui-native/kit';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A block row that opens its item, read as one `label`. With `onOpen` it
 * presses to open, and takes the link role when the caller gave an `href`,
 * since it opens a place; native follows `onOpen` alone. With no `onOpen` it
 * is one plain accessible view. The caller styles and fills it.
 */
export function blockOpenRow<M>(
  h: ThemedH<M>,
  options: {
    readonly key: string;
    readonly label: string;
    readonly href?: string | undefined;
    readonly onOpen?: M | undefined;
  },
) {
  const { onOpen } = options;
  if (onOpen === undefined) {
    return h.view
      .key(options.key)
      .prop('accessible', true)
      .prop('accessibilityLabel', options.label);
  }
  return Pressable(h, { onPress: onOpen })
    .key(options.key)
    .prop('accessible', true)
    .prop('accessibilityRole', options.href === undefined ? 'button' : 'link')
    .prop('accessibilityLabel', options.label);
}
