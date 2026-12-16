import type * as Native from '@effect/ui-native/Native';
import { scrollArea as scrollAreaStyles } from '@repo/design-system/ui/native/styles/scroll-area';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScrollAreaOptions } from '@repo/design-system/ui/scroll-area-options';
import { View } from 'effect/ui';

/**
 * A scroll area for touch: the content scrolls under the finger and the
 * system draws its own indicator, so the web's `type`, hide delay and thumb
 * have no native counterpart. It returns the content element, so chain the
 * children on it. A `both` area scrolls sideways inside a vertical scroll.
 */
export function scrollArea<M>(h: ThemedH<M>, options: ScrollAreaOptions<Native.ViewStyle> = {}) {
  const styles = scrollAreaStyles(h.reads.theme);
  const orientation = options.orientation ?? 'vertical';
  return h.view.style(styles.content.view).forward((content) => {
    const node = View.build(content, []);
    const across =
      orientation === 'vertical'
        ? node
        : h.scroll
            .horizontal()
            .prop('keyboardShouldPersistTaps', 'handled')
            .prop('keyboardDismissMode', 'interactive')
            .children(node);
    return h.view
      .style({ ...styles.root.view, ...options.style })
      .children(
        orientation === 'horizontal'
          ? across
          : h.scroll
              .prop('keyboardShouldPersistTaps', 'handled')
              .prop('keyboardDismissMode', 'interactive')
              .children(across),
      );
  });
}
