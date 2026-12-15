import { space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[6] },
});

/** A block page: the live block, then each of its states, in one frame with room between them. */
export function blockStates<M>(h: Html.H<M>, ...blocks: ReadonlyArray<View.Content<M>>) {
  return blockFrame(h).children(
    h.div.class(stylex.props(layout.stack).className).children(...blocks),
  );
}
