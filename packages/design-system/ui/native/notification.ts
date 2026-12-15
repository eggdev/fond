import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { notification as notificationStyles } from '@repo/design-system/ui/native/styles/notification';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { NotificationOptions } from '@repo/design-system/ui/options';
import { X } from 'lucide';

export function notification<M, R = never>(
  h: ThemedH<M>,
  options: NotificationOptions<M, Native.NoTextInput<M, R>>,
) {
  if (options.id !== undefined && options.dismissed?.includes(options.id)) {
    return null;
  }
  const s = notificationStyles(h.reads.theme);
  const variant = options.variant ?? 'default';
  const ink = variant === 'success' || variant === 'warning' ? s.onTint.text : undefined;
  return h.view.style({ ...s.root.view, ...(variant !== 'default' && s[variant].view) }).children(
    options.unread && h.view.prop('accessible', false).style(s.unread.view),
    options.icon && h.view.style(s.icon.view).children(options.icon),
    h.view
      .style(s.content.view)
      .children(
        h.text.style({ ...s.title.text, ...ink }).children(options.title),
        options.description !== undefined &&
          h.text.style({ ...s.description.text, ...ink }).children(options.description),
        options.action !== undefined && h.view.style(s.action.view).children(options.action),
      ),
    options.onDismiss &&
      Pressable(h, { onPress: options.onDismiss })
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', options.labels?.dismiss ?? 'Dismiss')
        .style(s.dismiss.view)
        .children(icon(h, { icon: X, size: 16, color: ink?.color ?? h.reads.theme.fgMuted })),
  );
}
