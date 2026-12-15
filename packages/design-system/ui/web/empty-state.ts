import type { EmptyOptions } from '@repo/design-system/ui/options';
import { emptyState as emptyStateStyles } from '@repo/design-system/ui/styles/empty-state';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

/**
 * The state of a list, a section or a screen with nothing to show: an icon,
 * a title, a description and an action. `tone: 'error'` is a load that failed,
 * distinct from an empty one: it takes the error colors and is spoken at once.
 */
export function emptyState<M, R = never>(h: Html.H<M>, options: EmptyOptions<View.Content<M, R>>) {
  const error = options.tone === 'error';
  const title = options.headingLevel === undefined ? h.p : h[`h${options.headingLevel}`];
  // An error carries three signals, so it draws the alert icon when the caller gives none.
  const icon = options.icon ?? (error ? uiIcon(h, { icon: CircleAlert, size: 24 }) : undefined);
  return h.div
    .attr('role', error ? 'alert' : 'status')
    .class(
      stylex.props(emptyStateStyles.root, error && emptyStateStyles.errorRoot).className,
      options.className,
    )
    .children(
      icon !== undefined &&
        icon !== null &&
        h.div
          .class(
            stylex.props(emptyStateStyles.iconBox, error && emptyStateStyles.errorBox).className,
          )
          .children(h.span.class(stylex.props(emptyStateStyles.icon).className).children(icon)),
      h.div
        .class(stylex.props(emptyStateStyles.copy).className)
        .children(
          title
            .class(
              stylex.props(emptyStateStyles.title, error && emptyStateStyles.errorTitle).className,
            )
            .children(options.title),
          Boolean(options.description) &&
            h.p
              .class(stylex.props(emptyStateStyles.description).className)
              .children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.div.class(stylex.props(emptyStateStyles.action).className).children(options.action),
    );
}
