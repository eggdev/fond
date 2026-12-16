import type { SpinnerOptions } from '@repo/design-system/ui/options';
import * as Options from '@repo/design-system/ui/options';
import { spinner as spinnerStyles } from '@repo/design-system/ui/styles/spinner';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function spinner<M>(h: Html.H<M>, options: SpinnerOptions = {}) {
  return h.span
    .attr('role', 'status')
    .attr('aria-label', options.label ?? 'Loading')
    .class(
      stylex.props(spinnerStyles.root, spinnerStyles[Options.spinnerSize(options)]).className,
      options.className,
    )
    .children(
      h.span.class(stylex.props(a11y.hidden).className).children(options.label ?? 'Loading...'),
    );
}
