import type { NotificationOptions } from '@repo/design-system/ui/options';
import { notification as styles } from '@repo/design-system/ui/styles/notification';
import { icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { X } from 'lucide';

export function notification<M, R = never>(
  h: Html.H<M>,
  options: NotificationOptions<M, View.Input<M, R>>,
) {
  if (options.id !== undefined && options.dismissed?.includes(options.id)) {
    return null;
  }
  const variant = options.variant ?? 'default';
  const ink = (variant === 'success' || variant === 'warning') && styles.onTint;
  return h.div
    .class(
      stylex.props(styles.root, variant !== 'default' && styles[variant]).className,
      options.className,
    )
    .children(
      options.unread &&
        h.div.attr('aria-hidden', 'true').class(stylex.props(styles.unread).className),
      options.icon && h.div.class(stylex.props(styles.icon).className).children(options.icon),
      h.div
        .class(stylex.props(styles.content).className)
        .children(
          h.p.class(stylex.props(styles.title, ink).className).children(options.title),
          options.description !== undefined &&
            h.p
              .class(stylex.props(styles.description, ink).className)
              .children(options.description),
          options.action !== undefined &&
            h.div.class(stylex.props(styles.action).className).children(options.action),
        ),
      options.onDismiss &&
        h.button
          .attrs({ type: 'button', 'aria-label': options.labels?.dismiss ?? 'Dismiss' })
          .class(stylex.props(styles.dismiss, ink).className)
          .on('click', options.onDismiss)
          .children(
            icon(h, { icon: X, size: 16 }),
            h.span
              .class(stylex.props(a11y.hidden).className)
              .children(options.labels?.dismiss ?? 'Dismiss'),
          ),
    );
}
