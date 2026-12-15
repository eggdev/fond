import type {
  AvatarStatusOptions,
  StatusIndicatorOptions,
} from '@repo/design-system/ui/avatar-options';
import { statusIndicator as statusIndicatorStyles } from '@repo/design-system/ui/styles/status-indicator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const label: globalThis.Record<StatusIndicatorOptions['status'], string> = {
  online: 'Online',
  offline: 'Offline',
  busy: 'Busy',
  away: 'Away',
  idle: 'Idle',
};

export function statusIndicator<M>(h: Html.H<M>, options: StatusIndicatorOptions) {
  const size = options.size ?? 'md';
  return h.div
    .class(stylex.props(statusIndicatorStyles.root).className, options.className)
    .children(
      h.span
        .class(stylex.props(statusIndicatorStyles.dot).className)
        .children(
          options.pulse &&
            options.status === 'online' &&
            h.span
              .attr('aria-hidden', 'true')
              .class(
                stylex.props(statusIndicatorStyles.ping, statusIndicatorStyles.online).className,
              ),
          h.span.class(
            stylex.props(
              statusIndicatorStyles.fill,
              statusIndicatorStyles[size],
              statusIndicatorStyles[options.status],
            ).className,
          ),
        ),
      options.showLabel &&
        h.span
          .class(stylex.props(statusIndicatorStyles.label).className)
          .children(label[options.status]),
    );
}

export function avatarStatus<M>(h: Html.H<M>, options: AvatarStatusOptions) {
  return h.span.class(
    stylex.props(statusIndicatorStyles.avatar, statusIndicatorStyles[options.status]).className,
    options.className,
  );
}
