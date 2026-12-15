import { Modal, Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import type { DialogOptions } from '@repo/design-system/ui/disclosure-options';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import type { Parts } from '@repo/design-system/ui/native/internal/overlay';
import * as Overlay from '@repo/design-system/ui/native/internal/overlay';
import { dialog as dialogStyles } from '@repo/design-system/ui/native/styles/dialog';
import { text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import type { View } from 'effect/ui';

export function dialog<M, R = never>(
  h: ThemedH<M>,
  options: DialogOptions<M, Native.NoTextInput<M, R>, Parts<M>, View.Content<M, R>>,
) {
  if ('view' in options) {
    return Overlay.renderOverlay(h, 'dialog', options);
  }
  if (!options.open) {
    return false;
  }
  const styles = dialogStyles(h.reads.theme);
  const dismissible = options.dismissible !== false;
  const size = options.size ?? 'md';
  const pending = options.pending === true;
  // A dialog that is not dismissible, or whose write is pending, closes only from its buttons.
  const closable = dismissible && !pending;
  const backdrop = closable
    ? Pressable(h, { onPress: options.onClose })
        .prop('accessible', false)
        .style(styles.backdrop.view)
    : h.view.prop('accessible', false).style(styles.backdrop.view);
  return Modal(h, {
    // Android's back request follows the same rule, so it never drops unsaved input.
    onRequestClose: () => (closable ? options.onClose : undefined),
    animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
    transparent: true,
  }).children(
    h.view.style({ flex: 1 }).children(
      backdrop,
      h.view
        .prop('pointerEvents', 'box-none')
        .style(styles.viewport.view)
        .children(
          h.view
            .prop('accessibilityViewIsModal', true)
            .style({ ...styles.panel.view, ...(size !== 'md' && styles[size].view) })
            .children(
              heading(h, 2).children(options.title),
              options.description !== undefined &&
                text(h).style({ color: h.reads.theme.fgMuted }).children(options.description),
              options.content,
              options.footer ??
                h.view.style(styles.actions.view).children(
                  button(h, {
                    label: options.closeLabel ?? 'Close',
                    variant: 'secondary',
                    disabled: pending,
                    onPress: options.onClose,
                  }),
                  options.confirmLabel !== undefined &&
                    options.onConfirm !== undefined &&
                    button(h, {
                      label: options.confirmLabel,
                      onPress: options.onConfirm,
                      loading: pending,
                      disabled: pending,
                      variant: options.destructive ? 'destructive' : 'primary',
                    }),
                ),
            ),
        ),
    ),
  );
}
export function dialogHeader<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return Overlay.header(h);
}
export function dialogFooter<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return Overlay.footer(h);
}
export function dialogPanel<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.style({ minHeight: 0 });
}
