import type { AspectRatioOptions } from '@repo/design-system/ui/options';
import { aspectRatio as aspectRatioStyles } from '@repo/design-system/ui/styles/aspect-ratio';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Caller attributes and children belong to the inner element, as in the source gallery. */
export function aspectRatio<M>(h: Html.H<M>, options: AspectRatioOptions = {}) {
  return h.div
    .style({ position: 'absolute', top: '0', right: '0', bottom: '0', left: '0' })
    .class(options.className)
    .forward((inner) =>
      h.div
        .class(stylex.props(aspectRatioStyles.frame).className)
        .style({ paddingBottom: `${100 / (options.ratio ?? 1)}%` })
        .attr('data-radix-aspect-ratio-wrapper', '')
        .children(inner),
    );
}
