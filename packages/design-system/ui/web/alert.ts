import type {
  AlertOptions,
  AlertTitleOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import { alert as alertStyles } from '@repo/design-system/ui/styles/alert';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

function titleElement<M>(h: Html.H<M>, className: string | undefined, compact: boolean) {
  return h.h5.class(
    stylex.props(alertStyles.title, compact && alertStyles.compactTitle).className,
    className,
  );
}
export function alertTitle<M>(h: Html.H<M>, options: AlertTitleOptions = {}) {
  return titleElement(h, options.className, options.size === 'sm');
}
export function alertDescription<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(alertStyles.description).className, options.className);
}
export function alert<M>(h: Html.H<M>, options: AlertOptions = {}) {
  const destructive = options.variant === 'destructive' || options.tone === 'danger';
  const compact = options.size === 'sm';
  return h.div
    .attr('role', 'alert')
    .class(
      stylex.props(
        alertStyles.root,
        destructive && alertStyles.destructive,
        options.tone === 'accent' && alertStyles.accent,
        options.icon && alertStyles.withIcon,
        compact && alertStyles.compact,
      ).className,
      options.className,
    )
    .children(
      options.icon &&
        icon(h, {
          icon: options.icon,
          size: 16,
          strokeWidth: options.iconStrokeWidth,
          className: stylex.props(alertStyles.icon, compact && alertStyles.compactIcon).className,
        }),
      options.title !== undefined && titleElement(h, undefined, compact).children(options.title),
      options.description !== undefined && alertDescription(h).children(options.description),
    );
}
