import type { EmptyOptions } from '@repo/design-system/ui/options';
import { empty as emptyStyles } from '@repo/design-system/ui/styles/empty';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function empty<M, R = never>(h: Html.H<M>, options: EmptyOptions<View.Content<M, R>>) {
  return h.div
    .class(stylex.props(emptyStyles.root).className, options.className)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.div
          .class(stylex.props(emptyStyles.iconBox).className)
          .children(h.span.class(stylex.props(emptyStyles.icon).className).children(options.icon)),
      h.div
        .class(stylex.props(emptyStyles.copy).className)
        .children(
          h.p.class(stylex.props(emptyStyles.title).className).children(options.title),
          Boolean(options.description) &&
            h.p
              .class(stylex.props(emptyStyles.description).className)
              .children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.div.class(stylex.props(emptyStyles.action).className).children(options.action),
    );
}
