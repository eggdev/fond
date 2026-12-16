import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxPopoverOptions } from '@repo/design-system/ui/ix-popover-options';
import * as IxPopoverState from '@repo/design-system/ui/ix-popover-state';
import { ixPopover as ixPopoverStyles } from '@repo/design-system/ui/native/styles/ix-popover';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const Control = Native.component({
  ...IxPopoverState.ixPopoverSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...IxPopoverState.ixPopoverState,
  parts: (p, model) => {
    const open = p.props.open ?? model.internal;
    return {
      open,
      trigger: p.part('view', (view) =>
        Pressable({ view }, { onPress: IxPopoverState.ixPopoverMessage.Toggled() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button'),
      ),
      backdrop: p.part('view', (view) =>
        Pressable({ view }, { onPress: IxPopoverState.ixPopoverMessage.CloseRequested() }).prop(
          'accessible',
          false,
        ),
      ),
      portal: p.part((builder) =>
        builder.on('requestClose', IxPopoverState.ixPopoverMessage.CloseRequested()),
      ),
    };
  },
});

/**
 * A button that opens a floating panel on native inside a modal. A tap outside
 * the panel or the hardware back request dismisses it.
 */
export function ixPopover<M, R = never>(
  h: ThemedH<M>,
  options: IxPopoverOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const styles = ixPopoverStyles(h.reads.theme);
  const triggerLabel =
    options.triggerLabel ?? (typeof options.trigger === 'string' ? options.trigger : options.label);
  return Control(h, {
    key: options.key,
    props: {
      open: options.open,
      defaultOpen: options.defaultOpen ?? false,
      side: options.side ?? 'bottom',
      align: options.align ?? 'center',
      offset: options.offset ?? 10,
      padding: options.padding ?? 8,
      arrowSize: options.arrowSize ?? 9,
      boundary: options.boundary ?? '',
    },
    onEmit: { OpenChanged: ({ open }) => options.onOpenChange?.(open) },
    view: (parts) =>
      h.view.children(
        parts
          .trigger(
            h.view
              .prop('accessibilityLabel', triggerLabel)
              .prop('accessibilityState', { expanded: parts.open })
              .style(styles.trigger.view),
          )
          .children(
            typeof options.trigger === 'string'
              ? h.text.style(styles.trigger.text).children(options.trigger)
              : options.trigger,
          ),
        parts.open &&
          parts
            .portal(
              Modal(h, {
                onRequestClose: () => {
                  /* The owned portal part binds the hardware back handler. */
                },
                transparent: true,
                animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                statusBarTranslucent: true,
              }),
            )
            .children(
              h.view.style({ flex: 1 }).children(
                parts.backdrop(h.view.style(styles.backdrop.view)),
                h.view
                  .prop('pointerEvents', 'box-none')
                  .style(styles.modal.view)
                  .children(
                    h.view
                      .prop('accessibilityViewIsModal', true)
                      .prop('accessibilityLabel', options.label)
                      .style(styles.panel.view)
                      .children(
                        h.view.style(styles.content.view).children(options.children ?? null),
                      ),
                  ),
              ),
            ),
      ),
  });
}
