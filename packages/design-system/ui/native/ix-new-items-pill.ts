import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxNewItemsPillOptions } from '@repo/design-system/ui/ix-new-items-pill-options';
import * as IxNewItemsPillState from '@repo/design-system/ui/ix-new-items-pill-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixNewItemsPill as ixNewItemsPillStyles } from '@repo/design-system/ui/native/styles/ix-new-items-pill';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxNewItemsPillControl = Native.component(IxNewItemsPillState.ixNewItemsPillSpec).make({
  init: () => null,
  update: {
    Pressed: ($) =>
      $.emit(IxNewItemsPillState.ixNewItemsPillEvents.Flushed({ count: $.props.count })),
  },
  parts: (p) => ({
    button: p.part('view', (view, label: string) =>
      Pressable({ view }, { onPress: IxNewItemsPillState.ixNewItemsPillMessage.Pressed() })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label),
    ),
  }),
});

export function ixNewItemsPill<M>(h: ThemedH<M>, options: IxNewItemsPillOptions<M>) {
  const anchor = options.anchor ?? 'top';
  const max = options.max ?? 99;
  const present = options.count > 0;
  const phrase = IxNewItemsPillState.formatNewItemsPhrase(options.count, max, options.label);
  const bottom = IxNewItemsPillState.isNewItemsAnchorBottom(anchor);
  const styles = ixNewItemsPillStyles(h.reads.theme);

  return IxNewItemsPillControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { count: options.count, anchor, max },
    onEmit: {
      Flushed: ({ count }) => options.onFlush?.(count),
    },
    view: (parts) =>
      h.view
        .prop('pointerEvents', 'box-none')
        .style({
          ...styles.root.view,
          ...(bottom ? styles.anchorBottom.view : styles.anchorTop.view),
        })
        .children(
          present &&
            parts
              .button(h.view, phrase)
              .style(styles.button.view)
              .children(
                h.view
                  .prop('accessibilityElementsHidden', true)
                  .style({
                    ...styles.icon.view,
                    ...(bottom ? { transform: [{ rotate: '180deg' }] } : {}),
                  })
                  .children(
                    icon(h, {
                      icon: IxNewItemsPillState.ixNewItemsArrowIcon,
                      size: 14,
                      strokeWidth: 2,
                      color: h.reads.theme.fg,
                    }),
                  ),
                h.text.style(styles.label.text).children(phrase),
              ),
          present &&
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({ opacity: 0, height: 0 })
              .children(phrase),
        ),
  });
}
