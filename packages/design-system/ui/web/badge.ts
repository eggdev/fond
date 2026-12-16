import * as Options from '@repo/design-system/ui/options';
import type { BadgeOptions } from '@repo/design-system/ui/options';
import { badge as badgeStyles } from '@repo/design-system/ui/styles/badge';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function badge<M>(h: Html.H<M>, options: BadgeOptions = {}) {
  const { size, variant } = Options.badgeParts(options);
  const element = h.div.class(
    stylex.props(badgeStyles.base, badgeStyles[variant], badgeStyles[size]).className,
    options.className,
  );
  const dot =
    options.dot === true
      ? h.span.attr('aria-hidden', 'true').class(stylex.props(badgeStyles.dot).className)
      : undefined;
  return dot === undefined && options.label === undefined
    ? element
    : element.children(dot, options.label);
}
