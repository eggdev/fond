import type { ScrollAreaOptions } from '@repo/design-system/ui/scroll-area-options';
import { scrollArea as scrollAreaStyles } from '@repo/design-system/ui/styles/scroll-area';
import { scrollAreaMount } from '@repo/design-system/ui/web/internal/scroll-area-mount';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Orientation = 'vertical' | 'horizontal';

/** The track and its thumb. The mount sizes and places the thumb, and shows or hides the track. */
function scrollBar<M>(h: Html.H<M>, orientation: Orientation, type: string) {
  const vertical = orientation === 'vertical';
  return h.div
    .attr('data-orientation', orientation)
    .attr('data-state', type === 'always' ? undefined : 'hidden')
    .class(stylex.props(scrollAreaStyles.bar, scrollAreaStyles[orientation]).className)
    .children(
      h.div
        .attr('data-state', 'hidden')
        .class(
          stylex.props(scrollAreaStyles.thumb, vertical && scrollAreaStyles.thumbVertical)
            .className,
        ),
    );
}

/**
 * Radix's scroll area, as shadcn draws it. It returns the content element
 * (the `display: table` wrapper Radix puts in the viewport), so chain the
 * children on it:
 *
 * ```ts
 * ScrollArea(h, { className: tall }).children(h.div.children(...))
 * ```
 */
export function scrollArea<M>(h: Html.H<M>, options: ScrollAreaOptions = {}) {
  const orientation = options.orientation ?? 'vertical';
  const type = options.type ?? 'hover';
  const vertical = orientation !== 'horizontal';
  const horizontal = orientation !== 'vertical';
  return h.div.class(stylex.props(scrollAreaStyles.content).className).forward((content) =>
    h.div
      .attr('dir', options.dir ?? 'ltr')
      .class(
        stylex.props(
          scrollAreaStyles.root,
          options.scrollbarGutter && scrollAreaStyles.gutter,
          options.scrollFade && scrollAreaStyles.fade,
        ).className,
        options.className,
      )
      .onMount(
        scrollAreaMount({
          type,
          hideDelay: options.scrollHideDelay ?? 600,
          dir: options.dir ?? 'ltr',
          forceMount: options.scrollbarOverflowOnly !== true,
        }),
      )
      .children(
        h.div
          .attr('data-radix-scroll-area-viewport', '')
          .class(
            stylex.props(
              scrollAreaStyles.viewport,
              horizontal ? scrollAreaStyles.scrollX : scrollAreaStyles.hiddenX,
              vertical ? scrollAreaStyles.scrollY : scrollAreaStyles.hiddenY,
            ).className,
            options.viewportClassName,
          )
          .children(content),
        vertical && scrollBar(h, 'vertical', type),
        horizontal && scrollBar(h, 'horizontal', type),
        vertical &&
          horizontal &&
          type !== 'scroll' &&
          h.div
            .attr('data-scroll-area-corner', '')
            .class(stylex.props(scrollAreaStyles.corner).className),
      ),
  );
}
