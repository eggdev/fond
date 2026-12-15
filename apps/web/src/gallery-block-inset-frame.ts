import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const layout = stylex.create({
  inset: {
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 3.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
});

/**
 * The frame of a block demo that sits in a bordered, page-colored panel: the
 * block frame, with an inset panel inside it. Returns the panel to add the block to.
 */
export function blockInsetFrame<M>(h: Html.H<M>) {
  return {
    frame: blockFrame(h),
    inset: h.div.class(stylex.props(layout.inset).className),
  };
}
