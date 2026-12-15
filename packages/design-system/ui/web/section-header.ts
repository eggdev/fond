import type { SectionHeaderOptions } from '@repo/design-system/ui/options';
import { section } from '@repo/design-system/ui/styles/section-header';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function sectionHeader<M, R = never>(
  h: Html.H<M>,
  options: SectionHeaderOptions<View.Content<M, R>>,
) {
  const size = options.size ?? 'md';
  return h.div
    .class(stylex.props(section.root).className, options.className)
    .children(
      h.div
        .class(stylex.props(section.copy).className)
        .children(
          h.h2.class(stylex.props(section[size]).className).children(options.title),
          Boolean(options.description) &&
            h.p
              .class(
                stylex.props(size === 'lg' ? section.largeDescription : section.description)
                  .className,
              )
              .children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.div.class(stylex.props(section.action).className).children(options.action),
    );
}
